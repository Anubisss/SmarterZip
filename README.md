# SmarterZip

An unofficial web client for Zipato smart homes. The project was created to address limitations in the usability of Zipato’s web and mobile client.
The project is not publicly deployed by me, so if you’d like to use it, you’ll need to host it yourself or run it locally.

## Features

- Automatic login
  - The server logs in to Zipato and selects the system based on the configuration, there is no login page
- Home page (rooms & devices)
  - Lamps
    - Toggle lamps on/off
    - The icon is yellow when lamps are on
  - Shutters
    - Displays current position (as a percentage and with an icon)
    - Allows raising or lowering shutters
    - Shutters can be stopped by clicking on the stop icon between the arrows
    - State refreshes automatically while adjusting
  - All states can be refreshed by clicking on the refresh icon (right side to the SmarterZip title)
  - All states refresh automatically every 60s
  - Simple responsive design
  - Rooms/devices can be renamed/ignored via config files
- Scheduler page
  - New scheduled tasks can be created
  - Tasks can be deleted
  - Each task will run once a day
  - Displays the last execution time for each task
- Assistant (optional AI chat)
  - Lamps and shutters can be controlled by chatting, e.g. "turn on the light in the kitchen"
  - Asks back with selectable options when it isn't clear which device should be controlled
  - The messages are stored only in the browser (last 30), and only the last 7 from the last 60 minutes are sent to the AI

## Limitations

Since this a personal project and Zipato doesn't have API documentation there were some features I either couldn't implement or didn't have time/motivation to do it.

- No thermostat support. My thermostats stopped sending data to the cloud (no idea why), so implementing this feature wasn’t feasible.
- Single account and system support only.
- No authentication. Anyone who can reach the web client can control the devices, so use it only in a trusted internal network.

## Used technologies

- FE: React, Nextjs, TypeScript, Tailwind CSS
- BE: Nodejs, Nextjs, TypeScript, SQLite

## Screenshots

![Home - rooms & devices](3.png)
![Mobile](4.png)
![Tablet](5.png)
![Scheduler](6.png)
![Assistant](7.png)

## Demo video

- <https://www.youtube.com/watch?v=CPHo--McWzQ>
- <https://www.youtube.com/watch?v=i53w90-4FZ4>

## How to start (API & web client)

Create 3 configuration files based on the examples provided in `config/*.json.example`

- `config/devices.json` - devices can be renamed (by device ID and name)
- `config/ignoredDevices.json` - put those devices (device ID) here which shouldn't be displayed
- `config/rooms.json` - configure all rooms to be shown on the homepage (by room ID and name)

Create an empty SQLite DB

```sh
sqlite3 smarterzip.sqlite3 "VACUUM;"
```

Configure the DB path in `.env`

- create the `.env` file from `.env.example`
- configure `DATABASE_PATH`
- configure `ZIPATO_EMAIL` and `ZIPATO_PASSWORD` (your Zipato account)
- configure `ZIPATO_SYSTEM_UUID` (if it's wrong, the available systems are logged by the server)

Install dependencies

```sh
npm i
```

Dev mode

```sh
npm run dev
```

Optimized production mode

```sh
npm run build
npm start
```

## How to start (scheduler)

Configuration

- Set it up similarly API & web client
- The `ZIPATO_*` variables aren't needed, since the scheduler uses the API

Dev mode

```sh
npm run scheduler:dev
```

Optimized production mode

```sh
npm run scheduler:build
npm run scheduler:prod
```

## How to start (agent - AI chat, optional)

A separate service which connects the chat to Gemini. The browser connects to it directly (websocket), and it controls the devices through the API.

Configuration (`.env`)

- `API_URL`
- `GEMINI_API_KEY` - can be created in [Google AI Studio](https://aistudio.google.com/api-keys)
- `GEMINI_MODEL` - optional, `gemini-3.5-flash-lite` by default
- `AGENT_PORT` - optional, the agent listens on this port, 6614 by default
- `AGENT_URL` - only for the API & web client: the address of the agent behind a reverse proxy, e.g. `https://smarterzip-agent.example.com`

The chat is shown only if `AGENT_PORT` or `AGENT_URL` is configured for the API & web client (`AGENT_URL` is used if both are). With `AGENT_PORT` the browser connects to the hostname of the web client on that port.

Without `GEMINI_API_KEY` the agent does nothing. Only the agent needs the key.

The prompt can be customized with an optional `config/agentPrompt.md` file (see `config/agentPrompt.md.example`), e.g. the language, nicknames of the devices or special behaviour.

- It replaces the [default prompt](src/agent/prompts/default.md)
- The `greeting` at the beginning of the file is the first message shown in the chat, it isn't sent to the LLM
- The [rules](src/agent/prompts/rules.md) of controlling the devices and the device list are always added, but the custom prompt is stronger, so it can override the rules

The agent accepts connections only from web pages with the same hostname (or from another subdomain of the same domain). Restart the agent when the rooms or devices change.

The last request sent to Gemini is saved to `lastGeminiRequest.json` (not in production), so it's easy to check the full prompt.

Dev mode (`npm run dev` starts it together with the API & web client)

```sh
npm run agent:dev
```

Optimized production mode

```sh
npm run agent:build
npm run agent:prod
```

## Simulation mode

Set `SIMULATION_MODE=true` for the API & web client to try things out without touching the real devices.

```sh
sqlite3 /tmp/simulation.sqlite3 "VACUUM;"
SIMULATION_MODE=true DATABASE_PATH=/tmp/simulation.sqlite3 npm run dev
```

- Rooms, devices and the initial states are read from Zipato (so the `ZIPATO_*` variables are still needed), after that every change happens only in the memory
- Every request is delayed as if Zipato had to respond (0.3 second for reading, 0.2 second for changing a state)
- Lamps change 0.5 second after that, shutters move gradually (20 seconds between 0% and 100%) and can be stopped
- The simulated states are lost when the server restarts
- The web client shows a banner while the simulation is on
- The scheduler uses the API, so it controls the simulated devices too. Use a separate database for the simulation (both for the web and the scheduler), otherwise your real tasks are marked as executed for today

## Docker

Build images locally via compose and start them.

```sh
HOST_PORT=6613 \
API_URL=http://web:3000/api \
CONFIG_PATH=/Users/abc/dev/smarterzip-config \
DATABASE_DIR=/Users/abc/dev/databases \
DATABASE_FILENAME=SmarterZip.sqlite3 \
DATABASE_LOGGING_ENABLED=false \
ZIPATO_EMAIL=mai@l.com \
ZIPATO_PASSWORD=pass \
ZIPATO_SYSTEM_UUID=id-ad-f \
docker-compose up --build -d
```

To enable the AI chat add `GEMINI_API_KEY` and `AGENT_PORT` (e.g. 6614) too.

## Docker (pre-built)

Use pre-built images and start them.

Config files (`rooms.json`, `devices.json`, `ignoredDevices.json`) are mounted at runtime via volume.

```sh
docker pull ghcr.io/anubisss/smarterzip-web:latest
docker pull ghcr.io/anubisss/smarterzip-scheduler:latest
docker pull ghcr.io/anubisss/smarterzip-agent:latest

docker run -d \
  --name smarterzip-web \
  --restart unless-stopped \
  -e API_URL=http://localhost:3000/api \
  -e DATABASE_PATH=/app/db/SmarterZip.sqlite3 \
  -e DATABASE_LOGGING_ENABLED=false \
  -e ZIPATO_EMAIL=mai@l.com \
  -e ZIPATO_PASSWORD=pass \
  -e ZIPATO_SYSTEM_UUID=id-ad-f \
  -e AGENT_PORT=6614 \
  -v /Users/abc/dev/databases:/app/db \
  -v /Users/abc/dev/smarterzip-config:/app/config \
  -p 6613:3000 \
  ghcr.io/anubisss/smarterzip-web:latest

docker run -d \
  --name smarterzip-scheduler \
  --restart unless-stopped \
  -e DATABASE_PATH=/app/db/SmarterZip.sqlite3 \
  -e DATABASE_LOGGING_ENABLED=false \
  -e API_URL=http://localhost:6613/api \
  -v /Users/abc/dev/databases:/app/db \
  ghcr.io/anubisss/smarterzip-scheduler:latest

docker run -d \
  --name smarterzip-agent \
  --restart unless-stopped \
  -e API_URL=http://192.168.0.10:6613/api \
  -e GEMINI_API_KEY=key \
  -v /Users/abc/dev/smarterzip-config:/app/config \
  -p 6614:6614 \
  ghcr.io/anubisss/smarterzip-agent:latest
```

`API_URL` of the agent has to be reachable from its container (e.g. the IP address of the host). Leave out `AGENT_PORT` and the agent if the AI chat isn't needed.

## Kubernetes / minikube

Load your local Docker images into minikube

```sh
minikube image load smarterzip-web:latest
minikube image load smarterzip-scheduler:latest
minikube image load smarterzip-agent:latest
```

Create an empty SQLite DB

```sh
minikube ssh
sudo mkdir -p /mnt/data/databases/sqlite
touch SmarterZip.sqlite3
exit
```

Create resources

```sh
kubectl apply -Rf k8s/
```

Don't forget to change the secrets!

Use kubectl or minikube dashboard

Forward the web port if needed

```sh
kubectl port-forward svc/web 8484:3000 -n smarterzip
kubectl port-forward svc/agent 30614:30614 -n smarterzip
```

After this you can access the web on <http://127.0.0.1:8484/>

## License

The MIT License (MIT)
