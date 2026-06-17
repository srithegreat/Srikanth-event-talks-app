import urllib.request
import xml.etree.ElementTree as ET
import re
from html.parser import HTMLParser
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

# Cache for release notes
_cache = {
    "data": None,
    "last_fetched": None
}

class ReleaseNotesHTMLParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.updates = []
        self.current_type = None
        self.current_html_chunks = []
        self.current_text_chunks = []
        
    def handle_starttag(self, tag, attrs):
        if tag == 'h3':
            self.save_current_update()
            self.current_type = ""
            self.current_html_chunks = []
            self.current_text_chunks = []
        else:
            if self.current_type is None:
                self.current_type = "General"
            attr_str = "".join([f' {k}="{v}"' for k, v in attrs])
            self.current_html_chunks.append(f"<{tag}{attr_str}>")
            
    def handle_endtag(self, tag):
        if tag == 'h3':
            pass
        else:
            self.current_html_chunks.append(f"</{tag}>")
            
    def handle_data(self, data):
        if self.current_type == "":
            self.current_type = data.strip()
        else:
            if self.current_type is None:
                if data.strip():
                    self.current_type = "General"
            self.current_html_chunks.append(data)
            self.current_text_chunks.append(data)
            
    def save_current_update(self):
        if self.current_type is not None:
            html_content = "".join(self.current_html_chunks).strip()
            text_content = re.sub(r'\s+', ' ', "".join(self.current_text_chunks)).strip()
            if html_content or text_content:
                self.updates.append({
                    'type': self.current_type or "General",
                    'html': html_content,
                    'text': text_content
                })
            self.current_type = None
            self.current_html_chunks = []
            self.current_text_chunks = []
            
    def close(self):
        super().close()
        self.save_current_update()

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    req = urllib.request.Request(
        url, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
    )
    with urllib.request.urlopen(req) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    for entry in root.findall('atom:entry', ns):
        title = entry.find('atom:title', ns)
        title_text = title.text if title is not None else "Unknown Date"
        
        updated = entry.find('atom:updated', ns)
        updated_text = updated.text if updated is not None else ""
        
        link = entry.find("atom:link[@rel='alternate']", ns)
        if link is None:
            link = entry.find("atom:link", ns)
        link_href = link.attrib.get('href', '') if link is not None else ""
        
        content = entry.find('atom:content', ns)
        content_html = content.text if content is not None else ""
        
        parser = ReleaseNotesHTMLParser()
        parser.feed(content_html)
        parser.close()
        
        entries.append({
            'date': title_text,
            'updated': updated_text,
            'link': link_href,
            'updates': parser.updates
        })
        
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    if force_refresh or _cache["data"] is None:
        try:
            data = fetch_and_parse_feed()
            _cache["data"] = data
            from datetime import datetime
            _cache["last_fetched"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        except Exception as e:
            if _cache["data"] is not None:
                # Fallback to cache if request fails
                return jsonify({
                    "success": True,
                    "source": "cache_fallback",
                    "error": str(e),
                    "last_fetched": _cache["last_fetched"],
                    "data": _cache["data"]
                })
            else:
                return jsonify({
                    "success": False,
                    "error": str(e)
                }), 500
                
    return jsonify({
        "success": True,
        "source": "live" if force_refresh else "cache",
        "last_fetched": _cache["last_fetched"],
        "data": _cache["data"]
    })

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
