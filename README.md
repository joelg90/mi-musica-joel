# Mi música — Joel

Primera prueba personal de una app web para subir, escuchar y compartir música propia. La idea a futuro es ampliarla para bandas locales de Gualeguaychú, pero esta versión empieza solamente con la música de Joel.

## Qué incluye esta primera versión

- Página pública y adaptable a celular, tablet y computadora.
- Reproductor persistente con anterior, siguiente, progreso y pausa.
- Integración con Media Session para controles del sistema y pantalla bloqueada cuando el navegador lo permite.
- Panel **Subir tema** para cargar audio y portada desde el navegador.
- Guardado local de temas de prueba con IndexedDB.
- Tema de prueba generado por la propia app.
- Botones para compartir la página o un tema publicado.
- PWA instalable con caché de la interfaz.
- Índice público de temas en `data/tracks.json`.

## Importante: prueba local vs. publicación

Un tema cargado desde **Subir tema** queda guardado en el navegador de Joel. Sirve para probar el reproductor, pero todavía no viaja con el enlace compartido.

Para publicar un tema en esta etapa:

1. Cargar el tema en el panel.
2. Exportar el índice con **Exportar índice**.
3. Colocar el audio en `music/` con el nombre indicado por el índice.
4. Colocar la portada, si existe, en `covers/`.
5. Reemplazar `data/tracks.json` por el índice exportado.
6. Subir los cambios y publicar el sitio.

Ejemplo de `data/tracks.json`:

```json
{
  "artist": {
    "name": "Joel",
    "tagline": "Canciones propias para escuchar y compartir.",
    "instagram": "https://instagram.com/joelg90"
  },
  "tracks": [
    {
      "id": "mi-tema",
      "title": "Mi tema",
      "genre": "Metal",
      "description": "Grabado en Gualeguaychú.",
      "audioUrl": "music/mi-tema.mp3",
      "coverUrl": "covers/mi-tema.jpg"
    }
  ]
}
```

## Probar localmente

Desde esta carpeta:

```bash
python3 -m http.server 8080
```

Después abrir `http://localhost:8080`.

También se puede publicar como sitio estático en GitHub Pages o Cloudflare Pages. Si se usa GitHub Pages con una cuenta gratuita, el repositorio debe ser público para que el sitio quede accesible.

## Próxima etapa recomendada

Para que Joel pueda subir un tema y compartirlo sin tocar archivos del repositorio:

1. Crear un proyecto gratuito de Supabase.
2. Activar autenticación solo para Joel.
3. Guardar metadatos en PostgreSQL.
4. Guardar audios y portadas en Supabase Storage o Cloudflare R2.
5. Mantener escucha pública sin cuenta.
6. Registrar reproducciones reales.
7. Recién después abrir cuentas y subida para otras bandas, con aprobación manual.

El archivo `supabase/schema.sql` deja preparada una base mínima para esa etapa.
