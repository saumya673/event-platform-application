# Packages, install scripts and supply-chain attacks

## Q: What is a supply-chain attack?

**Short answer:** An attack on the code you **depend on**, not on your own code. The attacker gets malicious code into a package you install (or one that package depends on), and it runs on your machine, your CI or your production servers. The most common route in the npm world is an **install script** that runs automatically during `npm install` or `pnpm install`.

Your app's "supply chain" is every package in `node_modules`: not only the ones you listed, but everything **they** depend on. Adding `drizzle-kit` alone added 14 packages. A typical Next.js project has hundreds.

### How attackers get in

| Method                     | What happens                                                                                                                           |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Account takeover**       | An attacker steals a maintainer's npm login (phishing, a leaked token) and publishes a poisoned new version of a real, popular package |
| **Malicious maintainer**   | A maintainer, or a new "helpful" co-maintainer, adds malicious code on purpose                                                         |
| **Typosquatting**          | A fake package with a near-identical name (`expresss`, `react-dom-x`) waiting for someone to mistype                                   |
| **Dependency confusion**   | A public package with the same name as a company's private internal package, so the installer picks the public (malicious) one         |
| **Compromised dependency** | A small, deep sub-dependency gets poisoned, and every package above it inherits it                                                     |

### What the malicious code usually does

- Steals secrets: `.env` files, SSH keys, npm tokens, cloud credentials, browser data
- Steals cryptocurrency wallet data
- Publishes itself into the victim's own packages to spread further (a "worm")

### Why install scripts are the main danger

A package can declare scripts (`preinstall`, `install`, `postinstall`) that run **automatically, with your user's permissions**, the moment it's installed, before you've imported or reviewed anything. Legitimate uses exist: downloading or checking a native program file (esbuild), compiling native code (`sharp`, `bcrypt`). But it's also arbitrary code running on your machine.

## Q: Why did pnpm say `ERR_PNPM_IGNORED_BUILDS` when installing drizzle-kit?

**Short answer:** pnpm blocks install scripts by default and makes you approve each package by name. `drizzle-kit` depends on `esbuild`, which has a `postinstall` script, so pnpm stopped and asked. It isn't an install failure; the packages were already installed.

- The decision is recorded in `pnpm-workspace.yaml` and committed, so everyone on the team gets the same answer:
  ```yaml
  allowBuilds:
    esbuild: true # approved: well-known package, script only checks its own program file
    sharp: false
    unrs-resolver: false
  ```
- Approve interactively with `pnpm approve-builds`, or edit the file and run `pnpm install`.
- **How to decide:** Is it a well-known, widely used package? What does the script actually do? Does the package really need it? For esbuild: tens of millions of weekly downloads, and the script verifies its platform-specific program file, so approve. If unsure, choose `false` and see whether the package works without it.

## Q: How do you defend against supply-chain attacks?

**Short answer:** Fewer and well-known dependencies, a committed lockfile, install scripts blocked by default with an allowlist, a short delay before trusting new versions, and audits in CI.

| Defense                                                   | How it helps                                                                                                 |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Lockfile** (`pnpm-lock.yaml`), committed                | Everyone installs the exact same versions and checksums; a new version never slips in silently               |
| **Block install scripts by default** (pnpm `allowBuilds`) | Unknown packages can't run code at install time                                                              |
| **Release-age delay** (pnpm `minimumReleaseAge`)          | Don't install versions published only minutes ago; most poisoned versions are found and removed within hours |
| **Fewer dependencies**                                    | A smaller attack surface; ask "do I need a package for this?"                                                |
| **Popular, maintained packages**                          | More eyes on the code; problems are found faster                                                             |
| **`pnpm audit`** / Dependabot / Socket                    | Alerts about known-vulnerable or suspicious packages                                                         |
| **Check the name carefully**                              | Avoids typosquats                                                                                            |
| **Least-privilege CI**                                    | Even if a package runs code, it can't reach production secrets                                               |

`✓ Lockfile passes supply-chain policies` in the pnpm output is pnpm confirming the lockfile meets the configured policies.

## Q: What are peer dependencies, and why did pnpm warn about ESLint?

**Short answer:** A peer dependency is a package saying "I don't bring my own copy of X; I plug into **your** X, and I've been tested with these versions of it." Plugins use this for their host tool. The warning means some ESLint plugins declare support up to ESLint 9, while this project uses ESLint 10. It's a "not officially tested" warning, not a failure.

Normal dependency vs peer dependency:

```
dependency:       my-package ──brings its own──► lodash
peer dependency:  eslint-plugin-react ──plugs into──► YOUR eslint (must be one I support)
```

A plugin can't bring its own copy of ESLint, because it has to add rules to the **one** ESLint your project runs. So it declares a range it supports, and the package manager checks your version against it.

What happened in this project:

```
your package.json
├── eslint 10.16.0                        ← the host
└── eslint-config-next 16.5.1             ← Next.js's lint preset
     ├── eslint-plugin-react 7.37.5       peer: eslint "^3 || ... || ^9.7"
     ├── eslint-plugin-jsx-a11y 6.10.2    peer: eslint "^3 || ... || ^9"
     └── eslint-plugin-import 2.32.0      peer: eslint "^2 || ... || ^9"
```

- `^9` means "9.x.x". None of the ranges include 10, so pnpm warns: "you have 10, these plugins only promise up to 9".
- The plugin authors haven't updated their declared range yet. That doesn't prove the plugins are broken, only that they're **untested** with 10.
- Checked: `pnpm lint` runs and exits with 0, so it works in practice.
- It came from the `create-next-app` template, not from anything installed later, and it only affects linting, not the running app.
- If lint ever crashed, the fix would be to align versions: wait for plugin updates, or pin `eslint` to `^9`.
- Inspect with `pnpm peers check`.

## Q: What are the other pnpm messages?

- **`The store at C:\... is not used...`:** pnpm keeps one shared copy of each package (the "store") and **hard-links** files into each project. Hard links can't cross drives, and the project is on `D:`, so pnpm uses a second store on `D:`. Harmless.
- **`deprecated subdependencies`:** packages deep inside a dependency (here, inside `drizzle-kit`) that their authors no longer maintain. It's the parent package's job to replace them.
- **`Update available!`:** a newer pnpm exists. The project pins its pnpm version in `package.json` (`packageManager`) so everyone uses the same one.
