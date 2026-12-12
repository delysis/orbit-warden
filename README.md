# Orbit Warden

A loose bolt can keep circling Earth long after its satellite stops working. Where does the bolt go? Spin the 3D globe, follow a cloud of fragments for a day, then design a way to bring a spacecraft home.

**[Play in your browser](https://delysis.github.io/orbit-warden/)** · **[Download the game for Windows](https://github.com/delysis/orbit-warden/releases/latest/download/Orbit-Warden.zip)** · **[Make your first edit](docs/first-edit.md)**

![Earth in the observatory with orbital tracks, a selected satellite and its altitude and speed](docs/observatory.png)

## Play on the family computer

1. Download **Orbit-Warden.zip** from the link above.
2. In File Explorer, right-click the ZIP, choose **Extract All**, then **Extract**.
3. Open the extracted **Orbit Warden.html** in Microsoft Edge or Chrome. Once downloaded, the whole game works offline.

Start with **Bring Pip home**. Pip has room for a small kit and 55 days to reach the atmosphere. Try a compact drag sail, press **Test design**, then try a wider one. What happens to the trip time? What happens to the weight?

| Where to go | Something to try |
| --- | --- |
| Observatory → Fragment cloud | Compare **Start** with **1 day**. All 72 pieces began together. Why did they spread out? |
| Engineering | Fit a drag sail, tether or thruster before launch, or send a tug with a magnetic dock, robotic arms or a net. Test the design and deploy a working one. |
| Cascade lab | Move the year slider to compare two imaginary orbital bands over 50 years. One has a cleanup crew. |
| Field guide | Read about Kessler syndrome, find the model assumptions, and follow links to NASA and ESA. The source links use the internet. |

## Make your own version

The [first-edit guide](docs/first-edit.md) walks through changing Pip’s mission briefing, seeing it in your copy, and undoing it. It includes a prompt Mom can paste into a coding chat. Local edits belong to your copy of the game.

For contributors, install Node.js 24 with npm. Run these commands from the source folder containing `package.json`.

```sh
npm ci
npm test
npm run build
```

Open `dist/index.html` to play the result. Run `npm run build` again after editing a source file. [AGENTS.md](AGENTS.md) maps features to files and explains which checks cover a change.

The game code uses the [ISC license](LICENSE). See the [asset credits](THIRD_PARTY.md) for the Earth imagery, fonts and icons.
