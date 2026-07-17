import sqlite3
import datetime
import os

DB_NAME = 'jobhunt.db'

def init_db():
    conn = sqlite3.connect(DB_NAME)
    c = conn.cursor()
    # Applications table
    c.execute('''
        CREATE TABLE IF NOT EXISTS applications (
            id TEXT PRIMARY KEY,
            job_title TEXT,
            company TEXT,
            location TEXT,
            salary TEXT,
            job_url TEXT,
            status TEXT,
            email_sent BOOLEAN,
            date TEXT,
            company_email TEXT,
            candidate_name TEXT,
            candidate_email TEXT,
            cover_letter TEXT,
            last_checked TEXT
        )
    ''')
    # Notifications table
    c.execute('''
        CREATE TABLE IF NOT EXISTS notifications (
            id TEXT PRIMARY KEY,
            type TEXT,
            title TEXT,
            desc TEXT,
            time TEXT,
            unread BOOLEAN
        )
    ''')
    # Profile table (simple single row)
    c.execute('''
        CREATE TABLE IF NOT EXISTS profile (
            id INTEGER PRIMARY KEY,
            name TEXT,
            email TEXT,
            phone TEXT,
            linkedin TEXT,
            github TEXT,
            salary TEXT,
            skills TEXT,
            exp TEXT,
            notice TEXT
        )
    ''')
    conn.commit()
    conn.close()

def dict_factory(cursor, row):
    d = {}
    for idx, col in enumerate(cursor.description):
        d[col[0]] = row[idx]
    return d

def get_db():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = dict_factory
    return conn

def add_application(app_data):
    conn = get_db()
    c = conn.cursor()
    c.execute('''
        INSERT INTO applications (id, job_title, company, location, salary, job_url, status, email_sent, date, company_email, candidate_name, candidate_email, cover_letter, last_checked)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        app_data['id'], app_data['job_title'], app_data['company'], app_data['location'], 
        app_data['salary'], app_data['job_url'], app_data['status'], app_data['email_sent'], 
        app_data['date'], app_data.get('company_email', ''), app_data['candidate_name'],
        app_data['candidate_email'], app_data['cover_letter'], datetime.datetime.now().isoformat()
    ))
    conn.commit()
    conn.close()

def get_all_applications():
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM applications ORDER BY date DESC")
    rows = c.fetchall()
    conn.close()
    return rows

def update_application_status(app_id, new_status):
    conn = get_db()
    c = conn.cursor()
    c.execute("UPDATE applications SET status = ? WHERE id = ?", (new_status, app_id))
    conn.commit()
    conn.close()

def get_applications_for_tracking():
    # Only track applications that aren't already rejected or finalized
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM applications WHERE status NOT IN ('rejected', 'hired') AND email_sent = 1")
    rows = c.fetchall()
    conn.close()
    return rows

def add_notification(notif_data):
    conn = get_db()
    c = conn.cursor()
    c.execute('''
        INSERT INTO notifications (id, type, title, desc, time, unread)
        VALUES (?, ?, ?, ?, ?, ?)
    ''', (
        notif_data['id'], notif_data['type'], notif_data['title'], notif_data['desc'], 
        notif_data['time'], notif_data['unread']
    ))
    conn.commit()
    conn.close()

def get_all_notifications():
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM notifications ORDER BY time DESC")
    rows = c.fetchall()
    conn.close()
    return rows

def mark_notifications_read():
    conn = get_db()
    c = conn.cursor()
    c.execute("UPDATE notifications SET unread = 0")
    conn.commit()
    conn.close()

def get_profile():
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT * FROM profile WHERE id = 1")
    row = c.fetchone()
    conn.close()
    return row

def save_profile(p):
    conn = get_db()
    c = conn.cursor()
    c.execute("SELECT id FROM profile WHERE id = 1")
    if c.fetchone():
        c.execute('''
            UPDATE profile SET name=?, email=?, phone=?, linkedin=?, github=?, salary=?, skills=?, exp=?, notice=?
            WHERE id = 1
        ''', (p['name'], p['email'], p['phone'], p['linkedin'], p['github'], p['salary'], p['skills'], p['exp'], p['notice']))
    else:
        c.execute('''
            INSERT INTO profile (id, name, email, phone, linkedin, github, salary, skills, exp, notice)
            VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (p['name'], p['email'], p['phone'], p['linkedin'], p['github'], p['salary'], p['skills'], p['exp'], p['notice']))
    conn.commit()
    conn.close()

# Initialize DB on load
if not os.path.exists(DB_NAME):
    init_db()
else:
    # Ensure tables exist
    init_db()
