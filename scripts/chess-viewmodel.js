(function (root) {
  'use strict';

  function ChessViewModel(engine) {
    this.engine = engine;
    this.game = engine.createGame();
    this.undoStack = [];
    this.selected = null;
    this.flipped = false;
    this.pendingPromotion = null;
    this.listeners = [];
    this.hint = 'Choose a piece to see its legal moves.';
  }

  ChessViewModel.prototype.subscribe = function (listener) {
    this.listeners.push(listener);
    return function () {
      var index = this.listeners.indexOf(listener);
      if (index >= 0) this.listeners.splice(index, 1);
    }.bind(this);
  };

  ChessViewModel.prototype.notify = function () {
    var view = this.getView();
    this.listeners.slice().forEach(function (listener) { listener(view); });
  };

  ChessViewModel.prototype.getView = function () {
    var status = this.engine.getStatus(this.game);
    var legal = this.selected === null ? [] : this.engine.getLegalMoves(this.game, this.selected);
    var legalTargets = {};
    legal.forEach(function (move) { legalTargets[move.to] = move; });
    var latest = this.game.moves.length ? this.game.moves[this.game.moves.length - 1] : null;
    var squares = [];
    var row, col, actualRow, actualCol, index, piece, move;

    for (row = 0; row < 8; row += 1) {
      for (col = 0; col < 8; col += 1) {
        actualRow = this.flipped ? 7 - row : row;
        actualCol = this.flipped ? 7 - col : col;
        index = actualRow * 8 + actualCol;
        piece = this.game.board[index];
        move = legalTargets[index];
        squares.push({
          index: index,
          name: this.engine.squareName(index),
          piece: piece,
          glyph: this.engine.pieceGlyph(piece),
          light: (actualRow + actualCol) % 2 === 0,
          selected: this.selected === index,
          legalTarget: !!move,
          legalCapture: !!move && !!(piece || move.enPassant),
          lastMove: !!latest && (latest.from === index || latest.to === index),
          check: !!status.inCheck && piece && piece.type === 'k' && piece.color === status.turn
        });
      }
    }
    return {
      squares: squares,
      ranks: this.flipped ? ['1','2','3','4','5','6','7','8'] : ['8','7','6','5','4','3','2','1'],
      files: this.flipped ? ['h','g','f','e','d','c','b','a'] : ['a','b','c','d','e','f','g','h'],
      moves: this.game.moves.slice(),
      status: status,
      canUndo: this.undoStack.length > 0,
      flipped: this.flipped,
      hint: this.hint,
      moveCount: this.game.moves.length
    };
  };

  ChessViewModel.prototype.selectSquare = function (index) {
    var piece = this.game.board[index];
    var move, matches;
    if (this.engine.getStatus(this.game).gameOver) return { action: 'none' };

    if (this.selected !== null && this.selected !== index) {
      matches = this.engine.getLegalMoves(this.game, this.selected).filter(function (candidate) {
        return candidate.to === index;
      });
      if (matches.length) {
        if (matches[0].promotion) {
          this.pendingPromotion = { from: this.selected, to: index };
          this.hint = 'Choose what your pawn will become.';
          this.notify();
          return { action: 'promotion', color: this.game.turn };
        }
        move = matches[0];
        this.commitMove(move);
        return { action: 'moved' };
      }
    }

    if (piece && piece.color === this.game.turn) {
      this.selected = index;
      this.hint = this.engine.colorName(piece.color) + ' ' + piece.type.toUpperCase() + ' selected.';
    } else {
      this.selected = null;
      this.hint = piece ? 'Select one of your ' + this.engine.colorName(this.game.turn).toLowerCase() + ' pieces.' : 'Choose a piece to see its legal moves.';
    }
    this.notify();
    return { action: 'selected' };
  };

  ChessViewModel.prototype.choosePromotion = function (type) {
    if (!this.pendingPromotion || ['q', 'r', 'b', 'n'].indexOf(type) < 0) return false;
    this.commitMove({ from: this.pendingPromotion.from, to: this.pendingPromotion.to, promotion: type });
    this.pendingPromotion = null;
    return true;
  };

  ChessViewModel.prototype.commitMove = function (move) {
    this.undoStack.push(this.game);
    this.game = this.engine.playMove(this.game, move);
    this.selected = null;
    this.pendingPromotion = null;
    var status = this.engine.getStatus(this.game);
    this.hint = status.gameOver ? status.label : status.inCheck ? status.label + ' — find a safe square.' : 'Choose a piece to see its legal moves.';
    this.notify();
  };

  ChessViewModel.prototype.undo = function () {
    if (!this.undoStack.length) return;
    this.game = this.undoStack.pop();
    this.selected = null;
    this.pendingPromotion = null;
    this.hint = 'Last move undone.';
    this.notify();
  };

  ChessViewModel.prototype.newGame = function () {
    this.game = this.engine.createGame();
    this.undoStack = [];
    this.selected = null;
    this.pendingPromotion = null;
    this.hint = 'Choose a piece to see its legal moves.';
    this.notify();
  };

  ChessViewModel.prototype.flipBoard = function () {
    this.flipped = !this.flipped;
    this.notify();
  };

  root.ChessViewModel = ChessViewModel;
}(this));
