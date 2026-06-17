# BigQuery Release Hub 🚀

An interactive, premium developer dashboard built with **Python Flask** and **Vanilla Web technologies (HTML, CSS, JS)**. It aggregates, parses, searches, filters, and shares official Google Cloud BigQuery Release Notes, featuring a custom draft compiler to Tweet specific updates instantly.

---

## ✨ Features

- **Automated RSS Integration**: Synchronizes in real-time with the official Google Cloud BigQuery Atom feed.
- **Micro-Structured Parsing**: Decomposes raw daily updates into categorized components (Features, Fixes, Deprecations, Announcements).
- **Premium Dark Mode UI**: A Midnight Slate interface with linear gradients, custom glassmorphism components, and smooth hover animations.
- **Instant Search & Category Filters**: Dynamic counts update on-the-fly as you filter updates by keyword or type.
- **X (Twitter) Draft Composer**:
  - Simulates a social posting interface.
  - Multi-select capability to combine several updates into a single tweet.
  - Smart character validation (compensates for URL-shortener character lengths).
  - **Smart Auto-Trim**: Crops long update descriptions neatly to fit the 280-character limit without cutting words in half.
- **Smart Caching Layer**: Caches requests in memory to optimize load performance, with support for manual refresh actions.

---

## 🛠️ Tech Stack

- **Backend**: Python 3.13+, Flask
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom Variables, Flexbox, Grid), Vanilla JavaScript (ES6)
- **Icons**: FontAwesome v6.4.0
- **Typography**: Google Fonts (Outfit, Plus Jakarta Sans)

---

## 📂 Project Structure

```text
├── app.py                  # Flask backend server & XML/HTML Parsing engine
├── templates/
│   └── index.html          # Core dashboard layout and modal forms
├── static/
│   ├── css/
│   │   └── style.css       # Custom design styles, themes, and keyframe animations
│   └── js/
│       └── app.js          # Client-side state, search/filter algorithms, and X Composer
├── .gitignore              # Ignores bytecode, caches, environments, and editor configurations
└── README.md               # Project documentation
```

---

## 🚀 Setup & Installation

### Prerequisites
- Python 3.x installed on your machine.
- Pip (Python Package Manager).

### 1. Install Dependencies
Open your shell in the project directory and run:
```bash
pip install flask
```

### 2. Run the Web Application
Start the Flask development server:
```bash
python app.py
```
*(If on Windows with the Python Launcher installed, you can use `py app.py` instead).*

### 3. Open in Browser
Once running, navigate to:
**[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 💡 How to Use

1. **Refresh Feed**: Click the **Refresh Feed** button at the top right to force-sync the latest notes directly from Google Cloud.
2. **Search**: Enter text in the search bar to query updates instantly by category, date, or keywords.
3. **Category Filtering**: Click on the category pills (e.g. *Features*, *Deprecations*) to narrow down updates. The badge numbers represent matches for your active search text.
4. **Draft a Tweet**:
   - Check the custom checkbox or click the body of any card to select it.
   - Click the floating **Draft Tweet** button at the bottom of the screen (or click the quick share icon on any individual card).
   - Review your text inside the X Composer Modal, toggle the documentation link, and use **Smart Auto-Trim** if your text is too long.
   - Click **Post to X** to publish!
