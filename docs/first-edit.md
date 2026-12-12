# Give Pip a new mission briefing

**You choose what Pip sees from space. Mom can help with the setup.** By the end, opening **Bring Pip home** on your computer will show a sentence you wrote.

## Get the editable copy

1. Download the [source ZIP](https://github.com/delysis/orbit-warden/archive/refs/heads/main.zip). In File Explorer, right-click it and choose **Extract All**. Keep the original ZIP so you can start over.
2. With Mom, install **Node.js 24 LTS**. Choose version 24 and the **Windows Installer (.msi)**. You only need Node.js for editing and building. The installer includes npm, the tool that puts the game together. [Official Node.js downloads](https://nodejs.org/en/download)
3. Open the extracted folder that contains `Build game.cmd`, `package.json` and `src`. Double-click **Build game.cmd**. The first run downloads the project’s tools, builds the game and opens it in your browser.
4. Choose **Bring Pip home** and read the briefing at the top.

## Change one sentence

1. In the extracted folder, open `src` and right-click `missions.js`. Choose **Open with** and select a text editor such as Notepad.
2. Press **Ctrl+F** and find `Give this little weather satellite a way home before launch.` Replace just that sentence. Try these words.

   > Pip watches hurricanes from space. Can you pack a way home before launch?

   Leave the quote marks, the comma, and the next sentence about the light frame in place. Press **Ctrl+S**.
3. Double-click **Build game.cmd** again. In the browser window it opens, choose **Bring Pip home**. Look for your new briefing. Press **Test design** with the standard drag sail to check that Pip can still fly.

To undo the edit, put the original sentence back, save, and run **Build game.cmd** again. If you see the old briefing, open `dist\index.html` inside the folder you just built and press **Ctrl+R**.

## Ask a coding chat for help

For a nine-year-old, Mom operates ChatGPT and handles GitHub. The child can choose the idea, edit local files and play. [OpenAI’s age guidance](https://help.openai.com/en/articles/8313401-is-chatgpt-safe-for-all-ages) · [GitHub account requirements](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#3-account-requirements)

In a new chat, Mom can paste or attach [AGENTS.md](../AGENTS.md) and the small [missions file](../src/missions.js). Then send this prompt.

> We are editing Orbit Warden on Windows. Pip watches hurricanes. Help us rewrite just the first sentence of Pip’s mission briefing. Show the exact old sentence and its replacement, using words a nine-year-old knows. Keep all the mission numbers and code punctuation. Give us one thing to look for in the game after rebuilding.

In a text-only chat, apply the suggested replacement in your own editor and run **Build game.cmd**. If a command fails, copy the first error message and the few lines you edited into the chat. For a bigger idea, start with one change you can see or play and share the matching file from the [project map](../AGENTS.md).

## Run the project checks

In File Explorer, open the source folder with `package.json`. Click the address bar at the top, type `cmd` and press **Enter**. In the Command Prompt, run the tests.

```bat
npm test
```

The tests check the orbit math and engineering rules. If **Build game.cmd** shows an error, you can run its steps in Command Prompt to see where it stopped.

```bat
npm ci
npm run build
start "" dist\index.html
```

## Share your version

In the same Command Prompt, run `npm run release`. Send the resulting `dist\Orbit-Warden.zip` to someone who wants to play your edition. To keep your edits on GitHub too, Mom can [fork this project](https://github.com/delysis/orbit-warden/fork), open the same source file in her fork, choose the pencil to edit it, and commit the changed wording.
