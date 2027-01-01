FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

RUN groupadd --system ticketino \
    && useradd --system --gid ticketino ticketino \
    && install -d -o ticketino -g ticketino /var/lib/ticketino/data /app/media
COPY manage.py .
COPY api/ api/
COPY assets/ assets/
COPY myproject/ myproject/
COPY --chown=ticketino:ticketino media/ media/

USER ticketino
EXPOSE 8000
CMD ["sh", "-c", "python manage.py migrate --noinput && exec python manage.py runserver 0.0.0.0:8000 --noreload"]
