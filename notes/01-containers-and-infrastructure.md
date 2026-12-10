# Containers, VMs, Docker Compose and Kubernetes

## Q: What are pods, nodes, VMs, clusters, Kubernetes and containers? Explain the whole picture.

**Short answer:** A VM simulates a whole computer with its own OS. A container separates one app plus its dependencies while sharing the host's kernel, so it's much lighter. Docker Compose runs several containers on one machine. Kubernetes runs containers across many machines (nodes, grouped into a cluster) and wraps them in pods.

**Details:** each layer solved a problem the previous one left open:

1. **Physical machine (bare metal):** a real computer. Running many apps directly on one OS causes conflicts: different Node versions, one crash affecting the others, one security hole reaching all of them.
2. **Virtual machine (VM):** a **hypervisor** splits one physical machine into several simulated computers, each with its **own full OS**.
   - ✅ Strong separation
   - ❌ Heavy (gigabytes each), slow to start (minutes)
   - An AWS EC2 instance or a DigitalOcean droplet is a VM.
3. **Container:** separates apps **without** a separate OS each. All containers share the host **kernel**, but each has its own files, processes and network.
   - ✅ Light (megabytes), starts in about a second, portable ("works on every machine")
   - ❌ Weaker separation than a VM (one shared kernel)
   - **Image** = the packaged template (read-only). **Container** = a running copy of an image.
   - **Docker** = the most popular tool for building images and running containers.
4. **Docker Compose:** runs **several containers together on ONE machine**, all described in one YAML file. Ideal for local development.
5. **Kubernetes (K8s):** an **orchestrator** that manages containers across **MANY machines**. You describe the result you want ("10 copies of my app"), and it keeps that true: it restarts crashed containers, moves work off dead machines and rolls out updates without downtime.
   - **Node:** one machine (usually a VM) in the cluster
   - **Cluster:** all the nodes, plus the **control plane** (the "brain" that schedules and repairs)
   - **Pod:** the smallest unit Kubernetes runs. It wraps one or more containers that share a network address and always run together. Usually one container per pod.

| Term           | One-line meaning                                                    |
| -------------- | ------------------------------------------------------------------- |
| Container      | One isolated program plus its dependencies, sharing the host kernel |
| Image          | The template a container is started from                            |
| Pod            | Kubernetes' wrapper around one or more containers                   |
| VM             | A software-simulated computer with its own OS                       |
| Node           | One machine in a Kubernetes cluster                                 |
| Cluster        | A group of nodes managed together as one                            |
| Docker Compose | Several containers on **one** machine                               |
| Kubernetes     | Containers across **many** machines, self-repairing                 |

## Q: How does Docker run on Windows if containers need a Linux kernel?

**Short answer:** Docker Desktop quietly runs a small Linux VM, and the containers run inside it.

```
Windows laptop → Linux VM (hidden, run by Docker Desktop) → postgres + redis containers
```

## Q: Does this project need Kubernetes?

**Short answer:** No. Kubernetes solves scaling across many machines, which is a problem this project doesn't have, and it's complex to run.

A realistic path:

1. **Local:** Docker Compose
2. **Deploy:** the app on Vercel or a single VM, Postgres on a hosted service (Neon, Supabase, RDS), Redis on a hosted service (Upstash, Redis Cloud)
3. **Only with heavy traffic and a team to run it:** Kubernetes

## Q: Postgres is in one container. If we add Redis, is it a new container or the same one?

**Short answer:** A new, separate container. One service = one container = one main program.

```
services:
  postgres:   →  container 1
  redis:      →  container 2
```

Why keep them separate:

- **Separate restarts:** if Redis crashes, Postgres keeps running
- **Separate upgrades:** move Redis 8 → 9 without touching Postgres
- **Separate logs:** `docker compose logs redis`
- **Ready-made official images:** each contains one program; combining them means building a custom image
- **Matches production:** hosted databases are always separate services

## Q: What does "Docker Compose" mean?

**Short answer:** A tool built into Docker that reads one YAML file describing several containers and manages them as a group. You _compose_ an app out of several pieces.

Without Compose, every service needs one long `docker run` command:

```
docker run -d -e POSTGRES_USER=... -e POSTGRES_PASSWORD=... -p 5432:5432 -v postgres-data:/var/lib/postgresql postgres:18-alpine
```

The compose file is the same options (`-e`, `-p`, `-v`) written down so they're readable and repeatable.

| Command                               | What it does                                         |
| ------------------------------------- | ---------------------------------------------------- |
| `docker compose up -d`                | start all services in the background                 |
| `docker compose up -d postgres`       | start one service                                    |
| `docker compose ps`                   | show status and health                               |
| `docker compose logs redis`           | show one service's logs                              |
| `docker compose exec redis redis-cli` | run a command inside a container                     |
| `docker compose stop`                 | stop (containers remain)                             |
| `docker compose down`                 | remove the containers (volumes **kept**)             |
| `docker compose down -v`              | remove the containers **and volumes** (data deleted) |

Compose also creates a **private network** where services reach each other by service name (`postgres`, `redis`). An app running on the host (not in a container) uses `localhost` and the port mappings instead.

## Q: When a reviewer clones the project, does it install Docker and start everything?

**Short answer:** No. Cloning only downloads files: nothing runs, nothing gets installed. The README must list the prerequisites (Docker, Node, pnpm) and the commands to run.

| Thing                    | Automatic on clone?                         |
| ------------------------ | ------------------------------------------- |
| Docker gets installed    | ❌ the reviewer installs Docker Desktop     |
| Postgres and Redis start | ❌ the reviewer runs `docker compose up -d` |
| Node packages            | ❌ the reviewer runs `pnpm install`         |
| Images download          | ✅ but only when `docker compose up` runs   |
| Tables created           | ❌ needs a migration command                |

What the compose file _does_ remove: installing Postgres and Redis, choosing versions and setting passwords.
