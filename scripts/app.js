(function () {
  'use strict';

  var viewModel = new ChessViewModel(Chess);
  var board = document.getElementById('chessboard');
  var rankLabels = document.getElementById('rank-labels');
  var fileLabels = document.getElementById('file-labels');
  var moveList = document.getElementById('move-list');
  var moveCount = document.getElementById('move-count');
  var statusTitle = document.getElementById('status-title');
  var statusDetail = document.getElementById('status-detail');
  var statusPip = document.getElementById('status-pip');
  var hint = document.getElementById('board-hint');
  var undoButton = document.getElementById('undo-move');
  var promotionDialog = document.getElementById('promotion-dialog');
  var promotionOptions = document.getElementById('promotion-options');
  var pieceNames = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' };

  function appendLabel(container, text) {
    var span = document.createElement('span');
    span.textContent = text;
    container.appendChild(span);
  }

  function render(view) {
    board.textContent = '';
    rankLabels.textContent = '';
    fileLabels.textContent = '';

    view.squares.forEach(function (square, position) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'square ' + (square.light ? 'light' : 'dark');
      if (square.selected) button.className += ' selected';
      if (square.lastMove) button.className += ' last-move';
      if (square.check) button.className += ' check-square';
      if (square.legalCapture) button.className += ' legal-capture';
      else if (square.legalTarget) button.className += ' legal-target';
      button.setAttribute('role', 'gridcell');
      button.setAttribute('aria-label', describeSquare(square));
      button.setAttribute('data-index', String(square.index));
      button.setAttribute('aria-selected', square.selected ? 'true' : 'false');
      if (square.piece) {
        var piece = document.createElement('span');
        piece.className = 'piece piece-' + (square.piece.color === 'w' ? 'white' : 'black');
        piece.setAttribute('aria-hidden', 'true');
        piece.textContent = square.glyph;
        button.appendChild(piece);
      }
      board.appendChild(button);
      if (position % 8 === 0) appendLabel(rankLabels, view.ranks[Math.floor(position / 8)]);
    });
    view.files.forEach(function (file) { appendLabel(fileLabels, file); });

    renderMoves(view.moves);
    moveCount.textContent = String(view.moveCount);
    undoButton.disabled = !view.canUndo;
    hint.textContent = view.hint;
    document.getElementById('white-player').classList.toggle('active', !view.status.gameOver && view.status.turn === 'w');
    document.getElementById('black-player').classList.toggle('active', !view.status.gameOver && view.status.turn === 'b');
    statusTitle.textContent = view.status.label;
    statusDetail.textContent = statusMessage(view.status, view.moveCount);
    statusPip.className = 'status-pip';
    if (view.status.gameOver) statusPip.className += ' finished';
    else if (view.status.inCheck) statusPip.className += ' warning';
  }

  function describeSquare(square) {
    if (!square.piece) return square.name + (square.legalTarget ? ', legal move' : '');
    return Chess.colorName(square.piece.color) + ' ' + pieceNames[square.piece.type] + ', ' + square.name +
      (square.selected ? ', selected' : '') + (square.legalTarget ? ', legal capture' : '');
  }

  function statusMessage(status, count) {
    if (status.gameOver) return count ? count + ' half-moves played.' : 'Start whenever you feel like it.';
    if (status.inCheck) return 'The king is under attack. Choose a legal response.';
    return count ? count + ' half-moves played. Both sides are yours.' : 'A new game, whenever you’re ready.';
  }

  function renderMoves(moves) {
    moveList.textContent = '';
    if (!moves.length) {
      var empty = document.createElement('p');
      empty.className = 'empty-moves';
      empty.textContent = 'Your first move is waiting.';
      moveList.appendChild(empty);
      return;
    }
    var rows = [];
    moves.forEach(function (move) {
      var row = rows[move.number - 1];
      if (!row) {
        row = { number: move.number, white: '', black: '' };
        rows[move.number - 1] = row;
      }
      row[move.color === 'w' ? 'white' : 'black'] = move.notation;
    });
    rows.forEach(function (row, index) {
      var element = document.createElement('div');
      element.className = 'move-row';
      var number = document.createElement('span');
      number.className = 'move-number';
      number.textContent = String(index + 1) + '.';
      element.appendChild(number);
      ['white', 'black'].forEach(function (side) {
        var cell = document.createElement('span');
        cell.className = 'move-san' + (index === rows.length - 1 && row[side] ? ' latest' : '');
        cell.textContent = row[side] || '';
        element.appendChild(cell);
      });
      moveList.appendChild(element);
    });
    moveList.scrollTop = moveList.scrollHeight;
  }

  function handleBoardClick(event) {
    var target = event.target;
    while (target && target !== board && !target.hasAttribute('data-index')) target = target.parentNode;
    if (!target || target === board) return;
    var result = viewModel.selectSquare(parseInt(target.getAttribute('data-index'), 10));
    if (result.action === 'promotion') showPromotion(result.color);
  }

  function showPromotion(color) {
    promotionOptions.textContent = '';
    Chess.promotions.forEach(function (type) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'promotion-choice';
      button.setAttribute('aria-label', pieceNames[type]);
      button.appendChild(document.createTextNode(Chess.pieceGlyph({ type: type, color: color })));
      var label = document.createElement('span');
      label.textContent = pieceNames[type];
      button.appendChild(label);
      button.addEventListener('click', function () {
        viewModel.choosePromotion(type);
        promotionDialog.close();
      });
      promotionOptions.appendChild(button);
    });
    promotionDialog.showModal();
  }

  board.addEventListener('click', handleBoardClick);
  undoButton.addEventListener('click', function () { viewModel.undo(); });
  document.getElementById('new-game').addEventListener('click', function () {
    if (viewModel.game.moves.length && !window.confirm('Start a new game? The current moves will be cleared.')) return;
    viewModel.newGame();
  });
  document.getElementById('flip-board').addEventListener('click', function () { viewModel.flipBoard(); });
  promotionDialog.addEventListener('close', function () {
    if (viewModel.pendingPromotion) {
      viewModel.pendingPromotion = null;
      viewModel.hint = 'Promotion cancelled. Choose a piece to continue.';
      viewModel.notify();
    }
  });
  viewModel.subscribe(render);
  render(viewModel.getView());
}());
