(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Chess = factory();
  }
}(this, function () {
  'use strict';

  var FILES = 'abcdefgh';
  var PIECES = {
    w: { k: '\u2654', q: '\u2655', r: '\u2656', b: '\u2657', n: '\u2658', p: '\u2659' },
    b: { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' }
  };
  var PROMOTIONS = ['q', 'r', 'b', 'n'];
  var KNIGHT_STEPS = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
  var KING_STEPS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  var ROOK_DIRECTIONS = [[-1,0],[1,0],[0,-1],[0,1]];
  var BISHOP_DIRECTIONS = [[-1,-1],[-1,1],[1,-1],[1,1]];

  function inside(row, col) { return row >= 0 && row < 8 && col >= 0 && col < 8; }
  function squareName(index) { return FILES.charAt(index % 8) + (8 - Math.floor(index / 8)); }
  function colorName(color) { return color === 'w' ? 'White' : 'Black'; }
  function opposite(color) { return color === 'w' ? 'b' : 'w'; }

  function initialBoard() {
    var board = [];
    var back = ['r','n','b','q','k','b','n','r'];
    var col;
    for (col = 0; col < 8; col += 1) {
      board[col] = { type: back[col], color: 'b' };
      board[8 + col] = { type: 'p', color: 'b' };
      board[48 + col] = { type: 'p', color: 'w' };
      board[56 + col] = { type: back[col], color: 'w' };
    }
    return board;
  }

  function positionKey(state) {
    var fields = toFEN(state).split(' ');
    if (fields[3] !== '-' && !getLegalMoves(state).some(function (move) { return !!move.enPassant; })) fields[3] = '-';
    return fields.slice(0, 4).join(' ');
  }

  function createGame() {
    var state = {
      board: initialBoard(),
      turn: 'w',
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null,
      halfmove: 0,
      fullmove: 1,
      moves: [],
      repetitions: {}
    };
    state.repetitions[positionKey(state)] = 1;
    return state;
  }

  function findKing(state, color) {
    var i;
    for (i = 0; i < 64; i += 1) {
      if (state.board[i] && state.board[i].type === 'k' && state.board[i].color === color) return i;
    }
    return -1;
  }

  function isSquareAttacked(state, target, byColor) {
    var targetRow = Math.floor(target / 8);
    var targetCol = target % 8;
    var i, piece, row, col, dr, dc, nextRow, nextCol, directions, d;
    for (i = 0; i < 64; i += 1) {
      piece = state.board[i];
      if (!piece || piece.color !== byColor) continue;
      row = Math.floor(i / 8);
      col = i % 8;
      dr = targetRow - row;
      dc = targetCol - col;
      if (piece.type === 'p') {
        if (dr === (byColor === 'w' ? -1 : 1) && Math.abs(dc) === 1) return true;
      } else if (piece.type === 'n') {
        if ((Math.abs(dr) === 2 && Math.abs(dc) === 1) || (Math.abs(dr) === 1 && Math.abs(dc) === 2)) return true;
      } else if (piece.type === 'k') {
        if (Math.max(Math.abs(dr), Math.abs(dc)) === 1) return true;
      } else {
        directions = piece.type === 'r' ? ROOK_DIRECTIONS :
          piece.type === 'b' ? BISHOP_DIRECTIONS : ROOK_DIRECTIONS.concat(BISHOP_DIRECTIONS);
        for (d = 0; d < directions.length; d += 1) {
          nextRow = row + directions[d][0];
          nextCol = col + directions[d][1];
          while (inside(nextRow, nextCol)) {
            if (nextRow === targetRow && nextCol === targetCol) return true;
            if (state.board[nextRow * 8 + nextCol]) break;
            nextRow += directions[d][0];
            nextCol += directions[d][1];
          }
        }
      }
    }
    return false;
  }

  function isInCheck(state, color) {
    var king = findKing(state, color);
    return king < 0 || isSquareAttacked(state, king, opposite(color));
  }

  function addMove(moves, from, to, extra) {
    var move = { from: from, to: to };
    var key;
    if (extra) for (key in extra) if (Object.prototype.hasOwnProperty.call(extra, key)) move[key] = extra[key];
    moves.push(move);
  }

  function pseudoMoves(state, fromOnly) {
    var moves = [];
    var color = state.turn;
    var start = typeof fromOnly === 'number' ? fromOnly : 0;
    var end = typeof fromOnly === 'number' ? fromOnly + 1 : 64;
    var i, piece, row, col, direction, nextRow, nextCol, target, step, directions, d, distance;
    for (i = start; i < end; i += 1) {
      piece = state.board[i];
      if (!piece || piece.color !== color) continue;
      row = Math.floor(i / 8);
      col = i % 8;
      if (piece.type === 'p') {
        direction = color === 'w' ? -1 : 1;
        nextRow = row + direction;
        if (inside(nextRow, col) && !state.board[nextRow * 8 + col]) {
          target = nextRow * 8 + col;
          addPawnMove(moves, i, target, nextRow);
          if (row === (color === 'w' ? 6 : 1) && !state.board[(row + direction * 2) * 8 + col]) {
            addMove(moves, i, (row + direction * 2) * 8 + col, { doublePawn: true });
          }
        }
        for (step = -1; step <= 1; step += 2) {
          nextCol = col + step;
          if (!inside(nextRow, nextCol)) continue;
          target = nextRow * 8 + nextCol;
          if (state.board[target] && state.board[target].color !== color && state.board[target].type !== 'k') addPawnMove(moves, i, target, nextRow, { capture: true });
          else if (state.enPassant === target) addMove(moves, i, target, { capture: true, enPassant: true });
        }
      } else if (piece.type === 'n' || piece.type === 'k') {
        directions = piece.type === 'n' ? KNIGHT_STEPS : KING_STEPS;
        for (d = 0; d < directions.length; d += 1) {
          nextRow = row + directions[d][0];
          nextCol = col + directions[d][1];
          if (!inside(nextRow, nextCol)) continue;
          target = nextRow * 8 + nextCol;
          if (!state.board[target] || (state.board[target].color !== color && state.board[target].type !== 'k')) addMove(moves, i, target);
        }
        if (piece.type === 'k') addCastleMoves(state, moves, i);
      } else {
        directions = piece.type === 'r' ? ROOK_DIRECTIONS :
          piece.type === 'b' ? BISHOP_DIRECTIONS : ROOK_DIRECTIONS.concat(BISHOP_DIRECTIONS);
        for (d = 0; d < directions.length; d += 1) {
          for (distance = 1; distance < 8; distance += 1) {
            nextRow = row + directions[d][0] * distance;
            nextCol = col + directions[d][1] * distance;
            if (!inside(nextRow, nextCol)) break;
            target = nextRow * 8 + nextCol;
            if (!state.board[target]) addMove(moves, i, target);
            else {
              if (state.board[target].color !== color && state.board[target].type !== 'k') addMove(moves, i, target, { capture: true });
              break;
            }
          }
        }
      }
    }
    return moves;
  }

  function addPawnMove(moves, from, to, row, extra) {
    if (row === 0 || row === 7) {
      PROMOTIONS.forEach(function (promotion) {
        var attributes = {};
        var key;
        if (extra) for (key in extra) if (Object.prototype.hasOwnProperty.call(extra, key)) attributes[key] = extra[key];
        attributes.promotion = promotion;
        addMove(moves, from, to, attributes);
      });
    } else addMove(moves, from, to, extra);
  }

  function addCastleMoves(state, moves, from) {
    var color = state.turn;
    var row = color === 'w' ? 7 : 0;
    var enemy = opposite(color);
    var base = row * 8;
    if (from !== base + 4 || isInCheck(state, color)) return;
    if (state.castling[color + 'K'] && state.board[base + 7] &&
        state.board[base + 7].type === 'r' && state.board[base + 7].color === color &&
        !state.board[base + 5] && !state.board[base + 6] &&
        !isSquareAttacked(state, base + 5, enemy) && !isSquareAttacked(state, base + 6, enemy)) {
      addMove(moves, from, base + 6, { castle: 'K' });
    }
    if (state.castling[color + 'Q'] && state.board[base] &&
        state.board[base].type === 'r' && state.board[base].color === color &&
        !state.board[base + 1] && !state.board[base + 2] && !state.board[base + 3] &&
        !isSquareAttacked(state, base + 3, enemy) && !isSquareAttacked(state, base + 2, enemy)) {
      addMove(moves, from, base + 2, { castle: 'Q' });
    }
  }

  function applyRaw(state, move) {
    var next = {
      board: state.board.slice(),
      turn: opposite(state.turn),
      castling: {
        wK: state.castling.wK, wQ: state.castling.wQ,
        bK: state.castling.bK, bQ: state.castling.bQ
      },
      enPassant: null,
      halfmove: state.halfmove + 1,
      fullmove: state.fullmove + (state.turn === 'b' ? 1 : 0),
      moves: state.moves,
      repetitions: state.repetitions
    };
    var piece = next.board[move.from];
    var captured = move.enPassant ? next.board[move.to + (piece.color === 'w' ? 8 : -8)] : next.board[move.to];
    next.board[move.from] = null;
    if (move.enPassant) next.board[move.to + (piece.color === 'w' ? 8 : -8)] = null;
    if (move.castle) {
      var row = Math.floor(move.from / 8);
      if (move.castle === 'K') {
        next.board[row * 8 + 5] = next.board[row * 8 + 7];
        next.board[row * 8 + 7] = null;
      } else {
        next.board[row * 8 + 3] = next.board[row * 8];
        next.board[row * 8] = null;
      }
    }
    next.board[move.to] = move.promotion ? { type: move.promotion, color: piece.color } : piece;
    if (piece.type === 'k') {
      next.castling[piece.color + 'K'] = false;
      next.castling[piece.color + 'Q'] = false;
    }
    if (piece.type === 'r') clearRookRight(next.castling, piece.color, move.from);
    if (captured && captured.type === 'r') {
      clearRookRight(next.castling, captured.color, move.enPassant ? move.to + (piece.color === 'w' ? 8 : -8) : move.to);
    }
    if (move.doublePawn) next.enPassant = (move.from + move.to) / 2;
    if (piece.type === 'p' || captured) next.halfmove = 0;
    return next;
  }

  function clearRookRight(castling, color, square) {
    var row = color === 'w' ? 7 : 0;
    if (square === row * 8) castling[color + 'Q'] = false;
    if (square === row * 8 + 7) castling[color + 'K'] = false;
  }

  function getLegalMoves(state, fromOnly) {
    var candidates = pseudoMoves(state, fromOnly);
    var legal = [];
    var i, candidate, next;
    for (i = 0; i < candidates.length; i += 1) {
      candidate = candidates[i];
      next = applyRaw(state, candidate);
      if (!isInCheck(next, state.turn)) legal.push(candidate);
    }
    return legal;
  }

  function sameMove(a, b) {
    return a.from === b.from && a.to === b.to &&
      (!a.promotion || !b.promotion || a.promotion === b.promotion);
  }

  function moveNotation(state, move, legalMoves, next) {
    var piece = state.board[move.from];
    var capture = !!(state.board[move.to] || move.enPassant);
    var notation;
    if (move.castle) notation = move.castle === 'K' ? 'O-O' : 'O-O-O';
    else {
      notation = piece.type === 'p' ? (capture ? FILES.charAt(move.from % 8) : '') : piece.type.toUpperCase();
      if (piece.type !== 'p') {
        var alternatives = legalMoves.filter(function (candidate) {
          return candidate.from !== move.from && candidate.to === move.to &&
            state.board[candidate.from].type === piece.type;
        });
        if (alternatives.length) {
          var sameFile = alternatives.some(function (candidate) { return candidate.from % 8 === move.from % 8; });
          var sameRank = alternatives.some(function (candidate) { return Math.floor(candidate.from / 8) === Math.floor(move.from / 8); });
          if (!sameFile) notation += FILES.charAt(move.from % 8);
          else if (!sameRank) notation += String(8 - Math.floor(move.from / 8));
          else notation += squareName(move.from);
        }
      }
      if (capture) notation += 'x';
      notation += squareName(move.to);
      if (move.promotion) notation += '=' + move.promotion.toUpperCase();
    }
    if (isInCheck(next, next.turn)) notation += getLegalMoves(next).length ? '+' : '#';
    return notation;
  }

  function playMove(state, requested) {
    var legal = getLegalMoves(state);
    var candidate = null;
    var normalized = requested;
    var i;
    if (requested && typeof requested.from === 'string') normalized = {
      from: parseSquare(requested.from), to: parseSquare(requested.to), promotion: requested.promotion
    };
    for (i = 0; i < legal.length; i += 1) {
      if (sameMove(legal[i], normalized) && (!legal[i].promotion || !normalized.promotion || legal[i].promotion === normalized.promotion)) {
        candidate = legal[i];
        break;
      }
    }
    if (!candidate) throw new Error('That move is not legal.');
    if (candidate.promotion && normalized.promotion && normalized.promotion !== candidate.promotion) {
      for (i = 0; i < legal.length; i += 1) {
        if (legal[i].from === candidate.from && legal[i].to === candidate.to &&
            legal[i].promotion === normalized.promotion) candidate = legal[i];
      }
    }
    var next = applyRaw(state, candidate);
    var notation = moveNotation(state, candidate, legal, next);
    var record = {
      from: candidate.from,
      to: candidate.to,
      piece: state.board[candidate.from].type,
      color: state.turn,
      capture: !!(state.board[candidate.to] || candidate.enPassant),
      promotion: candidate.promotion || null,
      notation: notation,
      number: state.fullmove
    };
    next.moves = state.moves.concat([record]);
    next.repetitions = {};
    for (var key in state.repetitions) {
      if (Object.prototype.hasOwnProperty.call(state.repetitions, key)) next.repetitions[key] = state.repetitions[key];
    }
    var keyAfter = positionKey(next);
    next.repetitions[keyAfter] = (next.repetitions[keyAfter] || 0) + 1;
    return next;
  }

  function parseSquare(square) {
    if (typeof square === 'number') return square;
    if (typeof square !== 'string' || !/^[a-h][1-8]$/.test(square)) return -1;
    return (8 - parseInt(square.charAt(1), 10)) * 8 + FILES.indexOf(square.charAt(0));
  }

  function toFEN(state) {
    var rows = [];
    var row, col, piece, empty, text;
    for (row = 0; row < 8; row += 1) {
      text = '';
      empty = 0;
      for (col = 0; col < 8; col += 1) {
        piece = state.board[row * 8 + col];
        if (!piece) empty += 1;
        else {
          if (empty) { text += empty; empty = 0; }
          text += piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
        }
      }
      if (empty) text += empty;
      rows.push(text);
    }
    var castle = '';
    if (state.castling.wK) castle += 'K';
    if (state.castling.wQ) castle += 'Q';
    if (state.castling.bK) castle += 'k';
    if (state.castling.bQ) castle += 'q';
    return rows.join('/') + ' ' + state.turn + ' ' + (castle || '-') + ' ' +
      (state.enPassant === null ? '-' : squareName(state.enPassant)) + ' ' + state.halfmove + ' ' + state.fullmove;
  }

  function insufficientMaterial(state) {
    var pieces = [];
    var i, piece;
    for (i = 0; i < 64; i += 1) {
      piece = state.board[i];
      if (piece && piece.type !== 'k') pieces.push({ type: piece.type, square: i });
    }
    if (!pieces.length) return true;
    if (pieces.length === 1 && (pieces[0].type === 'b' || pieces[0].type === 'n')) return true;
    if (pieces.length === 2 && pieces[0].type === 'n' && pieces[1].type === 'n' &&
        pieces[0].color === pieces[1].color) return true;
    if (pieces.every(function (entry) { return entry.type === 'b'; })) {
      var colors = {};
      pieces.forEach(function (entry) {
        colors[(Math.floor(entry.square / 8) + entry.square % 8) % 2] = true;
      });
      return Object.keys(colors).length === 1;
    }
    return false;
  }

  function getStatus(state) {
    var legal = getLegalMoves(state);
    var check = isInCheck(state, state.turn);
    var key = positionKey(state);
    if (!legal.length && check) return { code: 'checkmate', turn: state.turn, inCheck: true, gameOver: true, winner: opposite(state.turn), label: colorName(opposite(state.turn)) + ' wins by checkmate' };
    if (!legal.length) return { code: 'stalemate', turn: state.turn, inCheck: false, gameOver: true, winner: null, label: 'Draw by stalemate' };
    if (state.repetitions[key] >= 3) return { code: 'repetition', turn: state.turn, inCheck: check, gameOver: true, winner: null, label: 'Draw by threefold repetition' };
    if (state.halfmove >= 100) return { code: 'fifty-move', turn: state.turn, inCheck: check, gameOver: true, winner: null, label: 'Draw by the fifty-move rule' };
    if (insufficientMaterial(state)) return { code: 'insufficient-material', turn: state.turn, inCheck: check, gameOver: true, winner: null, label: 'Draw — insufficient material' };
    if (check) return { code: 'check', turn: state.turn, inCheck: true, gameOver: false, winner: null, label: colorName(state.turn) + ' is in check' };
    return { code: 'active', turn: state.turn, inCheck: false, gameOver: false, winner: null, label: colorName(state.turn) + ' to move' };
  }

  return {
    createGame: createGame,
    getLegalMoves: getLegalMoves,
    playMove: playMove,
    getStatus: getStatus,
    isInCheck: isInCheck,
    isSquareAttacked: isSquareAttacked,
    toFEN: toFEN,
    parseSquare: parseSquare,
    squareName: squareName,
    pieceGlyph: function (piece) { return piece ? PIECES[piece.color][piece.type] : ''; },
    colorName: colorName,
    promotions: PROMOTIONS.slice()
  };
}));
