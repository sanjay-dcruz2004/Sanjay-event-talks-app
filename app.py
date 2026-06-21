import os
import xml.etree.ElementTree as ET
import hashlib
import requests
from bs4 import BeautifulSoup
from flask import Flask, render_template, jsonify

app = Flask(__name__)

# Route to serve the frontend homepage
@app.route('/')
def index():
    return render_template('index.html')

# API endpoint to fetch and parse BigQuery release notes XML feed
@app.route('/api/release-notes')
def release_notes():
    try:
        url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
        # Using a headers dictionary to mimic a standard browser agent and avoid potential blocks
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
        response = requests.get(url, headers=headers, timeout=15)
        response.raise_for_status()
        
        # Parse XML
        root = ET.fromstring(response.content)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries_data = []
        
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns)
            date_str = title.text.strip() if title is not None and title.text else "Unknown Date"
            
            updated = entry.find('atom:updated', ns)
            updated_str = updated.text.strip() if updated is not None and updated.text else ""
            
            link_elem = entry.find('atom:link[@rel="alternate"]', ns)
            if link_elem is None:
                link_elem = entry.find('atom:link', ns)
            link_url = link_elem.attrib.get('href', '') if link_elem is not None else ''
            
            content_elem = entry.find('atom:content', ns)
            html_content = content_elem.text if content_elem is not None and content_elem.text else ''
            
            if not html_content:
                continue
                
            # Parse the html content of the entry using BeautifulSoup
            soup = BeautifulSoup(html_content, 'html.parser')
            
            current_type = "General"
            current_elements = []
            parsed_updates = []
            
            # Iterate through child nodes to group content by h3 (type)
            for child in soup.contents:
                if child.name == 'h3':
                    if current_elements:
                        content_html = "".join(str(e) for e in current_elements).strip()
                        # Extract plain text for tweet preview and search filtering
                        text_content = BeautifulSoup(content_html, 'html.parser').get_text().strip()
                        parsed_updates.append({
                            'type': current_type,
                            'content': content_html,
                            'text': text_content
                        })
                        current_elements = []
                    current_type = child.get_text().strip()
                else:
                    if str(child).strip():  # Avoid appending empty lines or whitespaces
                        current_elements.append(child)
                        
            # Save the final block
            if current_elements:
                content_html = "".join(str(e) for e in current_elements).strip()
                text_content = BeautifulSoup(content_html, 'html.parser').get_text().strip()
                parsed_updates.append({
                    'type': current_type,
                    'content': content_html,
                    'text': text_content
                })
                
            # Fallback if no updates were parsed but HTML content exists
            if not parsed_updates and html_content:
                text_content = soup.get_text().strip()
                parsed_updates.append({
                    'type': "General",
                    'content': html_content,
                    'text': text_content
                })
                
            for update in parsed_updates:
                # Generate a stable unique ID based on date, type and content hash
                id_input = f"{date_str}-{update['type']}-{update['text'][:100]}"
                uid = hashlib.md5(id_input.encode('utf-8')).hexdigest()
                
                # Format relative links to absolute GCP docs if needed
                update_soup = BeautifulSoup(update['content'], 'html.parser')
                for a in update_soup.find_all('a'):
                    href = a.get('href', '')
                    if href.startswith('/'):
                        a['href'] = f"https://docs.cloud.google.com{href}"
                        a['target'] = "_blank"
                        a['rel'] = "noopener noreferrer"
                    elif href.startswith('http'):
                        a['target'] = "_blank"
                        a['rel'] = "noopener noreferrer"
                
                entries_data.append({
                    'id': uid,
                    'date': date_str,
                    'updated': updated_str,
                    'link': link_url,
                    'type': update['type'],
                    'content': str(update_soup),
                    'text': update['text']
                })
                
        return jsonify({
            'status': 'success',
            'count': len(entries_data),
            'notes': entries_data
        })
        
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
