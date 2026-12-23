'use strict';

var Chess = require('./chess.js');
var ChessViewModel = require('./chess-viewmodel.js').ChessViewModel;

function move(game, from, to, promotion) {
  return Chess.playMove(game, { from: from, to: to, promotion: promotion });
}

function emptyPosition(turn) {
  var game = Chess.createGame();
  game.board = [];
  for (var i = 0; i < 64; i += 1) game.board[i] = null;
  game.turn = turn;
  game.castling = { wK: false, wQ: false, bK: false, bQ: false };
  game.enPassant = null;
  game.moves = [];
  game.repetitions = {};
  return game;
}

var name = process.argv[2];
var result;
var game;
var status;

if (name === 'initial') {
  game = Chess.createGame();
  result = Chess.getLegalMoves(game).length + '|' + Chess.toFEN(game);
} else if (name === 'illegal') {
  game = Chess.createGame();
  try {
    move(game, 'e2', 'e5');
    result = 'accepted';
  } catch (error) {
    result = 'rejected';
  }
} else if (name === 'checkmate') {
  game = Chess.createGame();
  game = move(game, 'f2', 'f3');
  game = move(game, 'e7', 'e5');
  game = move(game, 'g2', 'g4');
  game = move(game, 'd8', 'h4');
  status = Chess.getStatus(game);
  result = status.code + '|' + status.winner + '|' + Chess.getLegalMoves(game).length;
} else if (name === 'castling') {
  game = Chess.createGame();
  game = move(game, 'e2', 'e4');
  game = move(game, 'e7', 'e5');
  game = move(game, 'g1', 'f3');
  game = move(game, 'b8', 'c6');
  game = move(game, 'f1', 'c4');
  game = move(game, 'g8', 'f6');
  game = move(game, 'e1', 'g1');
  result = game.moves[6].notation + '|' + game.board[61].type + game.board[61].color + '|' +
    game.board[62].type + game.board[62].color + '|' + game.castling.wK;
} else if (name === 'en-passant') {
  game = Chess.createGame();
  game = move(game, 'e2', 'e4');
  game = move(game, 'a7', 'a6');
  game = move(game, 'e4', 'e5');
  game = move(game, 'd7', 'd5');
  game = move(game, 'e5', 'd6');
  result = game.moves[4].capture + '|' + game.board[19].type + game.board[19].color + '|' + !!game.board[27];
} else if (name === 'promotion') {
  game = emptyPosition('w');
  game.board[60] = { type: 'k', color: 'w' };
  game.board[4] = { type: 'k', color: 'b' };
  game.board[8] = { type: 'p', color: 'w' };
  game = move(game, 'a7', 'a8', 'n');
  result = game.board[0].type + '|' + game.board[0].color + '|' + game.moves[0].notation;
} else if (name === 'stalemate') {
  game = emptyPosition('b');
  game.board[0] = { type: 'k', color: 'b' };
  game.board[18] = { type: 'k', color: 'w' };
  game.board[17] = { type: 'q', color: 'w' };
  status = Chess.getStatus(game);
  result = status.code + '|' + Chess.getLegalMoves(game).length + '|' + status.gameOver;
} else if (name === 'repetition') {
  game = Chess.createGame();
  for (var round = 0; round < 2; round += 1) {
    game = move(game, 'g1', 'f3');
    game = move(game, 'g8', 'f6');
    game = move(game, 'f3', 'g1');
    game = move(game, 'f6', 'g8');
  }
  status = Chess.getStatus(game);
  result = status.code + '|' + status.gameOver;
} else if (name === 'draw-rules') {
  game = emptyPosition('w');
  game.board[60] = { type: 'k', color: 'w' };
  game.board[4] = { type: 'k', color: 'b' };
  game.board[57] = { type: 'n', color: 'w' };
  game.board[62] = { type: 'n', color: 'w' };
  var materialStatus = Chess.getStatus(game);
  game.board[57] = null;
  game.board[62] = null;
  game.board[56] = { type: 'r', color: 'w' };
  game.halfmove = 100;
  var fiftyMoveStatus = Chess.getStatus(game);
  result = materialStatus.code + '|' + fiftyMoveStatus.code;
} else if (name === 'viewmodel') {
  var viewModel = new ChessViewModel(Chess);
  var initialView = viewModel.getView();
  viewModel.selectSquare(52);
  viewModel.selectSquare(36);
  var afterMove = viewModel.getView();
  viewModel.undo();
  var afterUndo = viewModel.getView();
  viewModel.flipBoard();
  result = initialView.squares.length + '|' + initialView.squares[0].name + '|' +
    afterMove.moveCount + '|' + afterMove.status.turn + '|' + afterUndo.moveCount + '|' +
    afterUndo.status.turn + '|' + viewModel.getView().squares[0].name;
} else {
  throw new Error('Unknown test probe: ' + name);
}

process.stdout.write(result);
