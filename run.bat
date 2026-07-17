@echo off
echo Installing requirements...
pip install -r requirements.txt
echo.
echo Starting JobHunt Pro...
python app.py
pause
