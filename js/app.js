/* 信贷题库搜题 - 应用逻辑 */
(function () {
  'use strict';

  var BANK = Array.isArray(window.QUIZ_BANK) ? window.QUIZ_BANK : [];
  var input = document.getElementById('q');
  var results = document.getElementById('results');
  var resultInfo = document.getElementById('resultInfo');
  var bankInfo = document.getElementById('bankInfo');
  var clearBtn = document.getElementById('clearBtn');
  var camBtn = document.getElementById('camBtn');

  bankInfo.textContent = BANK.length ? '共 ' + BANK.length + ' 题' : '题库未加载';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function normalize(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]/g, '');
  }
  function normalizeWithMap(s) {
    s = String(s == null ? '' : s);
    var norm = '', map = [];
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i).toLowerCase();
      if (/[\u4e00-\u9fa5a-z0-9]/.test(ch)) { norm += ch; map.push(i); }
    }
    return { norm: norm, map: map };
  }
  function bigramSet(s) {
    var set = new Set();
    for (var i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
    return set;
  }

  BANK.forEach(function (it, i) {
    it._id = it.id || (i + 1);
    it._normQ = normalize(it.question);
    var all = it.question + ' ' + (it.options || []).map(function (o) { return o.text; }).join(' ');
    it._normAll = normalize(all);
  });

  function exactSearch(qn) {
    var out = [];
    for (var i = 0; i < BANK.length; i++) {
      var it = BANK[i];
      var idx = it._normQ.indexOf(qn);
      if (idx !== -1) { out.push({ item: it, idx: idx, where: 'q' }); continue; }
      var idx2 = it._normAll.indexOf(qn);
      if (idx2 !== -1) out.push({ item: it, idx: idx2, where: 'a' });
    }
    return out;
  }

  function fuzzySearch(qn, limit) {
    if (qn.length < 4) return [];
    var grams = bigramSet(qn);
    if (!grams.size) return [];
    var arr = [];
    BANK.forEach(function (it) {
      var hit = 0;
      grams.forEach(function (g) { if (it._normAll.indexOf(g) !== -1) hit++; });
      var score = hit / grams.size;
      if (score >= 0.5) arr.push({ item: it, score: score });
    });
    arr.sort(function (a, b) { return b.score - a.score; });
    return arr.slice(0, limit);
  }

  function findRanges(text, q) {
    var nm = normalizeWithMap(text);
    var qn = normalize(q);
    if (!qn) return [];
    var ranges = [], idx = nm.norm.indexOf(qn);
    while (idx !== -1) {
      ranges.push({ s: nm.map[idx], e: nm.map[idx + qn.length - 1] + 1 });
      idx = nm.norm.indexOf(qn, idx + 1);
    }
    return ranges;
  }

  function highlight(text, ranges) {
    text = String(text == null ? '' : text);
    if (!ranges || !ranges.length) return esc(text);
    ranges = ranges.slice().sort(function (a, b) { return a.s - b.s; });
    var merged = [];
    ranges.forEach(function (r) {
      var last = merged[merged.length - 1];
      if (last && r.s <= last.e) { last.e = Math.max(last.e, r.e); }
      else merged.push({ s: r.s, e: r.e });
    });
    var html = '', pos = 0;
    merged.forEach(function (r) {
      html += esc(text.slice(pos, r.s));
      html += '<mark>' + esc(text.slice(r.s, r.e)) + '</mark>';
      pos = r.e;
    });
    return html + esc(text.slice(pos));
  }

  function answerLetters(ans) {
    var s = String(ans || '').trim().toUpperCase();
    if (!s) return '';
    if (/^[A-D]([\s、,，;；\/]*[A-D]){0,3}$/.test(s)) return s.replace(/[^A-D]/g, '');
    var m = s.match(/^([A-D])(?=[、,，.．\s])/);
    if (m) return m[1];
    return '';
  }

  function isCorrect(opt, item) {
    var letters = answerLetters(item.answer);
    if (letters) return letters.indexOf(opt.key) !== -1;
    var a = normalize(item.answer);
    if (!a) return false;
    var t = normalize(opt.text);
    return t === a || (t.length > 1 && t.indexOf(a) !== -1);
  }

  function renderList(list, q, fuzzy) {
    if (!list.length) { renderEmpty(); return; }
    var html = '';
    list.forEach(function (entry) {
      var it = entry.item;
      var qRanges = findRanges(it.question, q);
      var qHtml = highlight(it.question, qRanges);

      var optHtml = '';
      (it.options || []).forEach(function (o) {
        var ok = isCorrect(o, it);
        var oRanges = qRanges.length ? [] : findRanges(o.text, q);
        optHtml += '<li class="opt' + (ok ? ' correct' : '') + '">' +
          '<span class="letter">' + esc(o.key) + '</span>' +
          '<span class="text">' + highlight(o.text, oRanges) + '</span></li>';
      });

      var ansText = String(it.answer || '').trim();
      var letters = answerLetters(it.answer);
      var ansExtra = '';
      if (letters) {
        var parts = [];
        letters.split('').forEach(function (L) {
          var op = (it.options || []).filter(function (o) { return o.key === L; })[0];
          if (op) parts.push(L + '. ' + op.text);
        });
        if (parts.length) ansExtra = '　' + parts.join('；');
      }

      html += '<article class="card">' +
        '<div class="card-head">' +
          '<span class="tag tag-type">' + esc(it.type || '题目') + '</span>' +
          (it.dept ? '<span class="tag">' + esc(it.dept) + '</span>' : '') +
          (it.sheet ? '<span class="tag tag-sheet">' + esc(it.sheet) + '</span>' : '') +
          (fuzzy ? '<span class="tag" style="background:#fff7e6;color:#b45309;border-color:#fde68a">模糊匹配</span>' : '') +
          '<span class="tag">#' + esc(it._id) + '</span>' +
        '</div>' +
        '<p class="question">' + qHtml + '</p>' +
        (optHtml ? '<ul class="options">' + optHtml + '</ul>' : '') +
        '<div class="answer">答案：<strong>' + esc(ansText || '—') + '</strong>' + esc(ansExtra) + '</div>' +
      '</article>';
    });
    results.innerHTML = html;
  }

  function renderEmpty(msg) {
    results.innerHTML = '<div class="empty"><span class="big">🔍</span>' +
      esc(msg || '输入题目中的连续文字即可搜索题库') + '</div>';
  }

  var timer = null;

  function doSearch(raw) {
    var q = String(raw == null ? '' : raw).trim();
    var qn = normalize(q);
    if (!q || !qn) {
      resultInfo.textContent = '';
      renderEmpty();
      return;
    }
    var exact = exactSearch(qn);
    if (exact.length) {
      exact.sort(function (a, b) {
        if (a.where !== b.where) return a.where === 'q' ? -1 : 1;
        if (a.idx !== b.idx) return a.idx - b.idx;
        return a.item.question.length - b.item.question.length;
      });
      var list = exact.slice(0, 50).map(function (x) { return { item: x.item }; });
      resultInfo.textContent = '精确匹配 ' + exact.length + ' 题' + (exact.length > 50 ? '（显示前 50）' : '');
      renderList(list, q, false);
      return;
    }
    var fz = fuzzySearch(qn, 20);
    if (fz.length) {
      resultInfo.textContent = '未精确命中，模糊匹配 ' + fz.length + ' 题';
      renderList(fz, q, true);
      return;
    }
    resultInfo.textContent = '未找到';
    renderEmpty('没有找到匹配的题目。试试少输入几个字，或确认题库文件已正确生成。');
  }

  function scheduleSearch() {
    clearTimeout(timer);
    timer = setTimeout(function () { doSearch(input.value); }, 180);
  }

  input.addEventListener('input', scheduleSearch);
  clearBtn.addEventListener('click', function () {
    input.value = ''; input.focus(); doSearch('');
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && document.activeElement !== input) {
      e.preventDefault(); input.focus(); input.select();
    }
    if (e.key === 'Escape' && document.activeElement === input) {
      input.value = ''; doSearch('');
    }
  });

  function fromHash() {
    var h = location.hash || '';
    if (h.indexOf('#q=') === 0) {
      var q = decodeURIComponent(h.slice(3));
      input.value = q; doSearch(q); return true;
    }
    return false;
  }
  window.addEventListener('hashchange', fromHash);

  /* ---------- 拍照 OCR ---------- */
  var modal = document.getElementById('camModal');
  var video = document.getElementById('camVideo');
  var canvas = document.getElementById('camCanvas');
  var ocrStatus = document.getElementById('ocrStatus');
  var closeCamBtn = document.getElementById('closeCamBtn');
  var shootBtn = document.getElementById('shootBtn');
  var stream = null;

  function setInfo(t) { ocrStatus.textContent = t; }

  function openCam() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('当前浏览器不支持摄像头调用，请使用手机 Chrome / Safari 或更新系统浏览器。');
      return;
    }
    setInfo('正在打开摄像头…');
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false
    }).then(function (s) {
      stream = s;
      video.srcObject = s;
      modal.hidden = false;
      video.play();
      setInfo('将题目置于取景框内，光线充足、尽量对准文字。');
    }).catch(function (e) {
      alert('无法打开摄像头：' + (e && e.message ? e.message : e) +
        '\n请确认已允许摄像头权限，且通过 https 访问本页面。');
    });
  }

  function closeCam() {
    modal.hidden = true;
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
  }

  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = resolve;
      s.onerror = function () { reject(new Error('识别引擎加载失败，请检查网络')); };
      document.head.appendChild(s);
    });
  }

  function cleanOcr(text) {
    var lines = String(text || '').split(/\n+/)
      .map(function (s) { return s.replace(/\s+/g, ''); })
      .filter(function (s) { return s.length >= 2; })
      .filter(function (s) { return !/^[A-Da-d][.、．)）:：]/.test(s); });
    var t = lines.join('');
    t = t.replace(/^\d+[.、．]/, '');
    return t.slice(0, 100);
  }

  function runOCR(dataUrl) {
    setInfo('正在加载识别引擎（首次使用需下载语言包，约 10–20MB，请稍候）…');
    loadTesseract().then(function () {
      return Tesseract.createWorker('chi_sim', 1, {
        logger: function (m) {
          if (m.status === 'recognizing text') {
            setInfo('识别中… ' + Math.round((m.progress || 0) * 100) + '%');
          } else if (m.status) {
            setInfo(m.status + '…');
          }
        }
      });
    }).then(function (worker) {
      return worker.recognize(dataUrl).then(function (res) {
        return worker.terminate().then(function () { return res; });
      }, function (err) {
        return worker.terminate().then(function () { throw err; });
      });
    }).then(function (res) {
      var text = res && res.data ? res.data.text : '';
      var cleaned = cleanOcr(text);
      if (!cleaned) {
        setInfo('没有识别到文字，请靠近题目、保持光线充足后重拍。');
        return;
      }
      input.value = cleaned;
      doSearch(cleaned);
      setInfo('识别完成，已自动搜索。如结果不准，可在顶部搜索框修改文字。');
    }).catch(function (e) {
      setInfo('识别失败：' + (e && e.message ? e.message : e));
    });
  }

  function shoot() {
    if (!video.videoWidth) { setInfo('摄像头尚未就绪，请稍候…'); return; }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    var dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    closeCam();
    runOCR(dataUrl);
  }

  camBtn.addEventListener('click', openCam);
  closeCamBtn.addEventListener('click', closeCam);
  shootBtn.addEventListener('click', shoot);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeCam(); });

  if (!fromHash()) {
    if (!BANK.length) {
      renderEmpty('题库为空：请先运行 tools/convert.html 生成 data/questions.js 并上传到仓库。');
    } else {
      renderEmpty();
    }
  }
})();
