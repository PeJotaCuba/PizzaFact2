# Coffee-Bar Romeo y Julieta — Landing Page

Landing page oficial de **Coffee-Bar Romeo y Julieta** (Bayamo, Cuba) desarrollada con **React 19**, **Vite** y **Tailwind CSS**.

---

## 🚀 Despliegue en Vercel vía Vite

Este proyecto está 100% preconfigurado con `vercel.json` y optimizado para la CDN global de Vercel.

### Opción 1: Despliegue automático con GitHub (Recomendado)

1. Sube este proyecto a tu cuenta de **GitHub** (o GitLab/Bitbucket).
2. Entra en tu panel de [Vercel](https://vercel.com) e inicia sesión.
3. Haz clic en **"Add New..."** → **"Project"**.
4. Selecciona tu repositorio y haz clic en **"Import"**.
5. Vercel detectará automáticamente la configuración:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
6. Haz clic en **"Deploy"** y en menos de 1 minuto tu página estará activa con HTTPS gratuito y CDN mundial.

---

### Opción 2: Despliegue desde la terminal con Vercel CLI

Si tienes instalado Node.js en tu computadora:

```bash
# 1. Instalar o ejecutar la CLI de Vercel
npx vercel

# 2. Responde a las preguntas interactivas (Enter a los valores predeterminados)
# 3. Para desplegar directamente a producción:
npx vercel --prod
```

---

## 🛠️ Comandos locales

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo local
npm run dev

# Compilar para producción (genera la carpeta dist/)
npm run build

# Probar la versión compilada localmente
npm run preview
```

---

## 📁 Archivos de configuración de Vercel incluidos

- **`vercel.json`**: Configura las rutas SPA (reescribe todo a `index.html`), establece el framework Vite, la carpeta de salida `dist/` y añade cabeceras de caché inmutable (`Cache-Control: immutable`) para los assets y fotos.
- **`.vercelignore`**: Excluye archivos locales pesados o innecesarios para que la subida a Vercel sea ultrarrápida.
- **`vite.config.ts`**: Configurado con resolución limpia de rutas ESM y Tailwind CSS v4.
