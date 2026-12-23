# Quiet Square

A calm, single-player chessboard: one person chooses moves for both White and Black. The site is plain HTML, CSS, and JavaScript; no account, game server, build step, or runtime dependency is needed.

## Open in Visual Studio 2022

1. Open `Chess.sln` in Visual Studio 2022.
2. Select the `QuietSquare.MSTest` test project and run **Test > Run All Tests**. The tests execute the app's `scripts/chess.js` rules engine using Node.js, so install Node.js and ensure `node` is on `PATH`.
3. Open `index.html` in a browser to play. You can also serve the folder with any static web server; opening the file directly works.

The interface is the View (`index.html`, `styles.css`, `scripts/app.js`), `ChessViewModel` owns selection, game actions, undo, and presentation state, and `Chess` is the rules/model layer. The same rules engine is used by the browser and the MSTest suite.

## Features

- Legal move selection, check, checkmate, stalemate, threefold repetition, fifty-move, and insufficient-material draws.
- Castling, en passant, and all four promotion choices.
- Undo, reset, board flip, accessible square labels, responsive layout, and move notation.
- All state stays in the browser. The app does not load external fonts or send game data anywhere.

## Host on GitHub Pages

1. Push this folder to a GitHub repository's `main` branch.
2. In the repository, open **Settings > Pages** and choose **GitHub Actions** as the build and deployment source.
3. The included `.github/workflows/pages.yml` runs the MSTest suite and, when it passes, publishes the static site. The URL appears in the workflow deployment and Pages settings.

The workflow assumes the default branch is named `main`. For a differently named default branch, edit the `push.branches` value in the workflow.
