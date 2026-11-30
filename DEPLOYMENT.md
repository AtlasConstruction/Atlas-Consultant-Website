# Atlas Consultant Deployment

The repository root contains the deployable Next.js application in `preview/`.
The repository root is intentionally used as the Vercel Root Directory because
the project also contains root-level tooling and a second source tree.

## Vercel project settings

- Root Directory: `.`
- Framework Preset: `Next.js`
- Install Command: `pnpm --dir preview install --frozen-lockfile`
- Build Command: `pnpm --dir preview build`
- Output Directory: `preview/.next`

These settings are also committed in the root `vercel.json`. Do not set the
Vercel Root Directory to `preview`, and do not run the CLI from inside the
`preview/` directory. Doing either can make Vercel resolve the app as
`preview/preview` or look for the build manifest in the repository root.

## Preview deployment

Run from the repository root:

```powershell
cd "C:\Users\pc\Documents\Atlas Website"
pnpm dlx vercel --yes --scope rehan406
```

Do not add `--prod` for Preview work. Production deployment remains a separate
explicit operation after approval.

## Build-output verification

After a successful local build, the manifest must exist at:

```text
preview/.next/routes-manifest.json
```

Generated `.next` directories must not be committed to Git.
