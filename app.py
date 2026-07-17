import os
import requests
import time
from flask import Flask, render_template, request, jsonify
from dotenv import load_dotenv

import database
import email_tracker

load_dotenv()

app = Flask(__name__)

# Start background email tracker
email_tracker.start_tracker_thread()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/search', methods=['GET'])
def search_jobs():
    app_id = os.getenv('ADZUNA_APP_ID')
    app_key = os.getenv('ADZUNA_APP_KEY')
    country = os.getenv('ADZUNA_COUNTRY', 'in')
    
    query = request.args.get('what', 'software developer')
    where = request.args.get('where', '')
    salary_min = request.args.get('salary_min', '')
    
    if not app_id or not app_key:
        # Fallback to Remotive API (No keys required)
        try:
            url = f"https://remotive.com/api/remote-jobs?search={requests.utils.quote(query)}"
            if where:
                url += f"&category={requests.utils.quote(where)}" # Remotive uses category for filtering
            
            response = requests.get(url)
            response.raise_for_status()
            data = response.json()
            
            # Map Remotive format to Adzuna format for frontend compatibility
            results = []
            for j in data.get('jobs', []):
                results.append({
                    "id": j.get("id"),
                    "title": j.get("title"),
                    "company": {"display_name": j.get("company_name", "Company")},
                    "location": {"display_name": j.get("candidate_required_location", "Remote")},
                    "contract_type": j.get("job_type", "Full-time"),
                    "created": j.get("publication_date"),
                    "salary_min": j.get("salary", ""),
                    "salary_max": "",
                    "redirect_url": j.get("url", "#"),
                    "description": j.get("description", "")
                })
            
            return jsonify({
                "count": data.get('job-count', len(results)),
                "results": results
            })
        except Exception as e:
            return jsonify({"error": f"Failed to fetch jobs: {str(e)}"}), 500
    
    url = f"https://api.adzuna.com/v1/api/jobs/{country}/search/1?app_id={app_id}&app_key={app_key}&results_per_page=30&what={requests.utils.quote(query)}&content-type=application/json"
    
    if where:
        url += f"&where={requests.utils.quote(where)}"
    if salary_min:
        url += f"&salary_min={salary_min}"
        
    try:
        response = requests.get(url)
        response.raise_for_status()
        return jsonify(response.json())
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/apply', methods=['POST'])
def apply_job():
    data = request.json
    
    # Generate unique ID
    app_id = str(int(time.time() * 1000))
    data['id'] = app_id
    
    # Try sending email
    email_sent = False
    try:
        email_sent = email_tracker.send_application_email(data)
    except Exception as e:
        print(f"Failed to send email: {e}")
        
    data['email_sent'] = email_sent
    data['status'] = 'applied'
    data['date'] = time.strftime('%Y-%m-%d')
    
    # Save to database
    database.add_application(data)
    
    # Add notification
    database.add_notification({
        'id': str(int(time.time() * 1000)),
        'type': 'apply',
        'title': f"{'✅ Email sent' if email_sent else '⚠️ Saved locally'} - {data['company']}",
        'desc': f"Your application for '{data['job_title']}' was recorded.",
        'time': time.strftime('%Y-%m-%d %H:%M:%S'),
        'unread': True
    })
    
    return jsonify({"success": True, "id": app_id, "email_sent": email_sent})

@app.route('/api/applications', methods=['GET'])
def get_applications():
    apps = database.get_all_applications()
    return jsonify(apps)

@app.route('/api/applications/<app_id>/status', methods=['POST'])
def update_status(app_id):
    new_status = request.json.get('status')
    if new_status:
        database.update_application_status(app_id, new_status)
        return jsonify({"success": True})
    return jsonify({"error": "Invalid status"}), 400

@app.route('/api/applications/clear', methods=['POST'])
def clear_applications():
    conn = database.get_db()
    c = conn.cursor()
    c.execute("DELETE FROM applications")
    conn.commit()
    conn.close()
    return jsonify({"success": True})

@app.route('/api/notifications', methods=['GET'])
def get_notifications():
    notifs = database.get_all_notifications()
    return jsonify(notifs)

@app.route('/api/notifications/read', methods=['POST'])
def mark_notifs_read():
    database.mark_notifications_read()
    return jsonify({"success": True})

@app.route('/api/profile', methods=['GET', 'POST'])
def handle_profile():
    if request.method == 'GET':
        p = database.get_profile()
        return jsonify(p if p else {})
    else:
        database.save_profile(request.json)
        return jsonify({"success": True})

if __name__ == '__main__':
    print("Starting JobHunt Pro Server...")
    print("Ensure you have configured the .env file with your email and Adzuna API credentials.")
    app.run(debug=True, use_reloader=False) # use_reloader=False prevents tracker thread duplicating
