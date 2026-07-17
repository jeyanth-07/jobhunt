import smtplib
import imaplib
import email
from email.message import EmailMessage
import time
import threading
import os
import uuid
import datetime
from dotenv import load_dotenv
import database

load_dotenv()

EMAIL_ADDRESS = os.getenv('EMAIL_ADDRESS')
EMAIL_PASSWORD = os.getenv('EMAIL_PASSWORD')
IMAP_SERVER = os.getenv('IMAP_SERVER', 'imap.gmail.com')
IMAP_PORT = int(os.getenv('IMAP_PORT', '993'))
SMTP_SERVER = os.getenv('SMTP_SERVER', 'smtp.gmail.com')
SMTP_PORT = int(os.getenv('SMTP_PORT', '587'))

def send_application_email(app_data):
    if not EMAIL_ADDRESS or not EMAIL_PASSWORD:
        raise Exception("Email credentials not configured in .env file.")
        
    company_email = app_data.get('company_email', '')
    if not company_email:
        # For demonstration if company email isn't provided, send to oneself for tracking purposes
        company_email = EMAIL_ADDRESS
        
    msg = EmailMessage()
    msg['Subject'] = f"Application for {app_data['job_title']} - {app_data['candidate_name']}"
    msg['From'] = EMAIL_ADDRESS
    msg['To'] = company_email
    
    # We add a hidden tracking ID to easily match replies
    tracking_id = f"REF-{app_data['id']}"
    
    body = f"""Dear Hiring Team at {app_data['company']},

{app_data['cover_letter']}

--- APPLICATION DETAILS ---
Name: {app_data['candidate_name']}
Email: {app_data['candidate_email']}
Expected Salary: {app_data.get('salary', 'Not specified')}

Job Applied For: {app_data['job_title']}
Job URL: {app_data.get('job_url', 'N/A')}

Thank you for considering my application.

Best regards,
{app_data['candidate_name']}

[Please include this reference in your reply: {tracking_id}]
"""
    msg.set_content(body)

    # Send email
    try:
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            server.starttls()
            server.login(EMAIL_ADDRESS, EMAIL_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as e:
        print(f"Error sending email: {e}")
        return False

def check_for_replies():
    if not EMAIL_ADDRESS or not EMAIL_PASSWORD:
        return
        
    try:
        mail = imaplib.IMAP4_SSL(IMAP_SERVER, IMAP_PORT)
        mail.login(EMAIL_ADDRESS, EMAIL_PASSWORD)
        mail.select('inbox')
        
        # Only check unread emails
        status, response = mail.search(None, 'UNSEEN')
        if status == 'OK':
            for num in response[0].split():
                typ, data = mail.fetch(num, '(RFC822)')
                for response_part in data:
                    if isinstance(response_part, tuple):
                        msg = email.message_from_bytes(response_part[1])
                        subject = msg.get('Subject', '')
                        body = ""
                        
                        if msg.is_multipart():
                            for part in msg.walk():
                                if part.get_content_type() == "text/plain":
                                    try:
                                        body += part.get_payload(decode=True).decode()
                                    except:
                                        pass
                        else:
                            try:
                                body = msg.get_payload(decode=True).decode()
                            except:
                                pass
                                
                        process_email_content(subject, body, msg.get('From'))
        mail.close()
        mail.logout()
    except Exception as e:
        print(f"IMAP Error: {e}")

def process_email_content(subject, body, sender):
    apps = database.get_applications_for_tracking()
    
    subject_lower = subject.lower()
    body_lower = body.lower()
    
    # Keyword detection
    rejection_keywords = ['unfortunately', 'regret', 'not selected', 'moving forward with other candidates', 'not moving forward', 'rejected', 'other candidates']
    shortlist_keywords = ['interview', 'shortlisted', 'next steps', 'availability', 'call', 'assessment']
    
    for app in apps:
        # Check if the reply is for this app (using tracking ID or company name in subject/body)
        tracking_id = f"REF-{app['id']}"
        company_lower = app['company'].lower()
        
        if tracking_id in body or tracking_id in subject or (company_lower in sender.lower() or company_lower in subject_lower):
            
            new_status = None
            
            if any(kw in body_lower or kw in subject_lower for kw in rejection_keywords):
                new_status = 'rejected'
            elif any(kw in body_lower or kw in subject_lower for kw in shortlist_keywords):
                new_status = 'shortlisted'
            
            if new_status and app['status'] != new_status:
                database.update_application_status(app['id'], new_status)
                
                # Add notification
                database.add_notification({
                    'id': str(int(time.time()*1000)),
                    'type': 'warning' if new_status == 'rejected' else 'shortlist',
                    'title': f"Status Update: {app['company']}",
                    'desc': f"Your application for {app['job_title']} was marked as {new_status} based on a recent email.",
                    'time': datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                    'unread': True
                })

def tracker_daemon():
    while True:
        check_for_replies()
        # Check every 2 minutes
        time.sleep(120)

def start_tracker_thread():
    thread = threading.Thread(target=tracker_daemon, daemon=True)
    thread.start()
