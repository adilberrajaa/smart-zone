FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
# votre fichier qui vas avoir le programme de simulation doit avoir le nom simulation.py
CMD ["python", "-u", "simulation.py"]
