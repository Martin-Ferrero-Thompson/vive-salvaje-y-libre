# Vive Salvaje y Libre article editor

Run the following command from the project root and open [the local editor](http://127.0.0.1:4331/).

```sh
pnpm editor
```

Use **Español** or **English** to change the editor interface. Write each article in the language you want to use. The preview uses the current Spanish blog template.

- Choose **Nuevo artículo / New article** or search **Artículos del blog / Blog articles** to edit a copy of an existing post.
- Select an existing cover or upload a JPG, PNG or WebP up to 5 MB. Write the body in Markdown and add alternative text for the cover.
- Choose **Guardar borrador / Save draft** to keep your work on this computer. Switching articles also saves changes. Drafts are stored in `.cache/article-editor/drafts/`, so back up that folder before clearing the project cache.
- Choose **Previsualizar artículo / Preview article** to save the draft and build a private preview in Astro. Use **Móvil / Mobile** to see how the article reads on a phone-width viewport. The build can take several seconds. The preview is for reading the article and checking its layout. Site navigation leads outside the preview.
- When editing an existing article, its URL and original publication date are carried into its draft. A new draft can use a future date. Leaving the date blank displays today’s date in the preview.

The editor listens on loopback. Saved drafts and uploaded images are separate from the published collection. The preview builds in a temporary project copy under `.cache/article-editor/`. There is no publishing action yet.

Stop the editor with Ctrl+C in the terminal. The site’s development server can run separately on port 4321.
