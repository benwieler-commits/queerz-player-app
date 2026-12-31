# Guided creator

Open [creator.html](creator.html) from the same origin as the sheet. The checked-in bundle runs without Node or a separate website. To rebuild in this directory, use Node 24 and run

```sh
npm install --no-save --package-lock=false react@19.2.6 react-dom@19.2.6 lucide-react@1.31.0 scheduler@0.27.0 esbuild@0.28.0
npx --no-install esbuild creator.tsx --bundle --minify --jsx=automatic --legal-comments=inline --outfile=creator.js
```

Keep creator-licenses.txt with the bundle.
