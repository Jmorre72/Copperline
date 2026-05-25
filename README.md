# 🎸 Copperline — Tech Rider Manager

Web app voor het beheren van priklijsten en podiumopstellingen.

## Functies
- Optredens aanmaken en beheren
- Priklijst (channel list) per optreden
- Podiumopstelling (stage plot) met drag & drop
- Eigen micro / te voorzien per kanaal
- PDF export voor organisatoren
- Gedeelde data voor alle bandleden

## Stack
- **Backend:** Node.js + Express
- **Database:** PostgreSQL
- **Frontend:** Vanilla HTML/CSS/JS
- **Hosting:** Railway

---

## 🚀 Installatie op Railway

### Stap 1 — GitHub repo aanmaken
```bash
git init
git add .
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/JOUW-USERNAME/copperline.git
git push -u origin main
```

### Stap 2 — Railway project aanmaken
1. Ga naar [railway.app](https://railway.app) en log in
2. Klik **New Project**
3. Kies **Deploy from GitHub repo**
4. Selecteer jouw `copperline` repository

### Stap 3 — PostgreSQL toevoegen
1. In je Railway project, klik **+ New**
2. Kies **Database → PostgreSQL**
3. Railway maakt automatisch een `DATABASE_URL` variabele aan

### Stap 4 — Environment variabele instellen
In je Railway service → **Variables**, voeg toe:
```
NODE_ENV=production
```
(DATABASE_URL wordt automatisch ingevuld door Railway)

### Stap 5 — Deploy
Railway deployt automatisch bij elke `git push`.  
Jouw app is live op `https://jouw-app.railway.app` 🎉

---

## Lokaal draaien

```bash
# Installeer dependencies
npm install

# Maak .env aan (kopieer van .env.example)
cp .env.example .env
# Vul DATABASE_URL in met jouw lokale PostgreSQL

# Start de app
npm run dev
```

App draait op http://localhost:3000

---

## Gebruik
1. Open de app en voer je naam in
2. Maak een optreden aan
3. Vul de priklijst in (kanalen, micros, monitors)
4. Teken de podiumopstelling
5. Exporteer als PDF voor de organisator

Alle data wordt opgeslagen in de gedeelde PostgreSQL database —  
iedereen in de band ziet dezelfde informatie.
