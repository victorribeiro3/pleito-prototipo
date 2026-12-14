/* Mini runtime para rodar um .dc.html fora do claude.ai (React 18 UMD). */
(function () {
  window.addEventListener('error', function (ev) { try { document.body.insertAdjacentHTML('afterbegin', '<pre style="color:#b00;white-space:pre-wrap;font-size:11px">Erro: ' + String(ev.message) + '</pre>'); } catch (e) {} });
  var hideCss = document.createElement('style');
  hideCss.textContent = 'x-dc{display:none!important}';
  document.head.appendChild(hideCss);
  if (!document.querySelector('meta[name=viewport]')) {
    var m = document.createElement('meta'); m.name = 'viewport';
    m.content = 'width=device-width, initial-scale=1'; document.head.appendChild(m);
  }
  var EVENTS = ['Click','Change','Input','KeyDown','KeyUp','KeyPress','Submit','Focus','Blur','MouseEnter','MouseLeave','MouseDown','MouseUp','MouseOver','MouseOut','MouseMove','PointerDown','PointerUp','PointerMove','PointerEnter','PointerLeave','TouchStart','TouchEnd','TouchMove','Scroll','Wheel','DoubleClick','ContextMenu','Paste','Copy','Cut','DragStart','Drag','DragEnd','DragOver','DragEnter','DragLeave','Drop','Load','Error','AnimationEnd','TransitionEnd','Select'];
  var EVMAP = {}; EVENTS.forEach(function (e) { EVMAP[('on' + e).toLowerCase()] = 'on' + e; });
  EVMAP.ondblclick = 'onDoubleClick';
  var ATTRMAP = { 'class': 'className', 'for': 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', maxlength: 'maxLength', minlength: 'minLength', inputmode: 'inputMode', autocomplete: 'autoComplete', autofocus: 'autoFocus', colspan: 'colSpan', rowspan: 'rowSpan', spellcheck: 'spellCheck', contenteditable: 'contentEditable', srcset: 'srcSet', crossorigin: 'crossOrigin', enterkeyhint: 'enterKeyHint', novalidate: 'noValidate', accesskey: 'accessKey', 'xlink:href': 'xlinkHref', 'http-equiv': 'httpEquiv', datetime: 'dateTime', referrerpolicy: 'referrerPolicy' };
  var BOOL = { disabled: 1, checked: 1, readOnly: 1, required: 1, autoFocus: 1, multiple: 1, selected: 1, hidden: 1, open: 1, noValidate: 1 };
  var HOLE = /\{\{\s*([\s\S]+?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([\s\S]+?)\s*\}\}\s*$/;
  var TABLEISH = { TABLE: 1, TBODY: 1, THEAD: 1, TFOOT: 1, TR: 1, COLGROUP: 1 };

  function lookup(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true; if (expr === 'false') return false;
    if (expr === 'null') return null; if (expr === 'undefined') return undefined;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    if (/^'.*'$|^".*"$/.test(expr)) return expr.slice(1, -1);
    var parts = expr.split('.'); var v;
    for (var i = 0; i < scope.length; i++) { if (scope[i] && parts[0] in Object(scope[i])) { v = scope[i][parts[0]]; break; } }
    for (var j = 1; j < parts.length; j++) { if (v == null) return undefined; v = v[parts[j]]; }
    return v;
  }
  function str(v) { return v == null || v === false ? '' : String(v); }
  function interp(s, scope) { return s.replace(HOLE, function (_, e) { return str(lookup(e, scope)); }); }
  function attrVal(s, scope) { var m = s.match(WHOLE); return m ? lookup(m[1], scope) : (s.indexOf('{{') >= 0 ? interp(s, scope) : s); }
  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }
  function styleObj(s) {
    var o = {}; if (!s) return o; var buf = '', depth = 0, decls = [];
    for (var i = 0; i < s.length; i++) { var c = s[i]; if (c === '(') depth++; else if (c === ')') depth--; if (c === ';' && depth === 0) { decls.push(buf); buf = ''; } else buf += c; }
    decls.push(buf);
    decls.forEach(function (d) { var k = d.indexOf(':'); if (k < 0) return; var p = d.slice(0, k).trim(), v = d.slice(k + 1).trim(); if (!p) return;
      if (p.indexOf('--') === 0) o[p] = v; else o[camel(p.indexOf('-ms-') === 0 ? p.slice(1) : p)] = v; });
    return o;
  }

  function buildChildren(parent, scope, inSvg) {
    var out = [], kids = parent.childNodes, tableish = parent.nodeType === 1 && TABLEISH[parent.tagName];
    for (var i = 0; i < kids.length; i++) {
      var r = build(kids[i], scope, inSvg, tableish);
      if (r == null) continue;
      if (Array.isArray(r)) r.forEach(function (x) { out.push(x); }); else out.push(r);
    }
    return out;
  }
  function keyed(arr) { return arr.map(function (x, i) { return (x && typeof x === 'object' && x.$$typeof && x.key == null) ? React.cloneElement(x, { key: 'k' + i }) : x; }); }

  function build(node, scope, inSvg, tableish) {
    var R = React;
    if (node.nodeType === 3) { var t = node.nodeValue; if (tableish && !t.trim()) return null; return t.indexOf('{{') >= 0 ? interp(t, scope) : t; }
    if (node.nodeType !== 1) return null;
    var tag = node.tagName.toLowerCase();
    if (tag === 'template' && node.hasAttribute('data-sc')) {
      var kind = node.getAttribute('data-sc');
      if (kind === 'if') { var cond = attrVal(node.getAttribute('value') || '', scope); if (!cond) return null; return keyed(buildChildren(node.content, scope, inSvg)); }
      if (kind === 'for') {
        var list = attrVal(node.getAttribute('list') || '', scope) || []; var as = node.getAttribute('as') || 'item'; var res = [];
        Array.prototype.forEach.call(list, function (it, idx) { var sc = {}; sc[as] = it; sc.$index = idx;
          var ch = keyed(buildChildren(node.content, [sc].concat(scope), inSvg));
          res.push(R.createElement(R.Fragment, { key: 'f' + idx }, ch)); });
        return res;
      }
    }
    if (tag === 'helmet') return null;
    var svg = inSvg || tag === 'svg';
    var props = {}, hasHandler = false, attrs = node.attributes;
    for (var i = 0; i < attrs.length; i++) {
      var a = attrs[i], name = a.name, raw = a.value;
      if (name.indexOf('hint-') === 0) continue;
      var v = attrVal(raw, scope);
      if (EVMAP[name]) { if (typeof v === 'function') { props[EVMAP[name]] = v; hasHandler = true; } continue; }
      if (name === 'style') { props.style = (v && typeof v === 'object') ? v : styleObj(str(v)); continue; }
      if (name === 'ref') { if (v) props.ref = v; continue; }
      if (name === 'key') { props.key = v; continue; }
      var pn = ATTRMAP[name] || name;
      if (svg && pn.indexOf('-') > 0 && pn.indexOf('data-') !== 0 && pn.indexOf('aria-') !== 0) pn = camel(pn);
      if (BOOL[pn] && typeof v === 'string' && raw.indexOf('{{') < 0) v = true;
      if (pn.indexOf('aria-') === 0 && typeof v === 'boolean') v = String(v);
      props[pn] = v;
    }
    if (tag === 'textarea') { var tx = node.textContent; if (!('value' in props) && tx) props.defaultValue = interp(tx, scope); }
    if ((tag === 'input' || tag === 'textarea' || tag === 'select') && !hasHandler) {
      if ('value' in props) { props.defaultValue = props.value; delete props.value; }
      if ('checked' in props) { props.defaultChecked = props.checked; delete props.checked; }
    }
    if (tag === 'input' || tag === 'textarea') {
      if ('value' in props && props.value == null) props.value = '';
      return R.createElement(tag, props);
    }
    var children = (tag === 'template') ? [] : keyed(buildChildren(node, scope, svg));
    return R.createElement.apply(null, [tag, props].concat(children));
  }

  function start() {
    fetch(location.href, { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (src) {
      var a = src.indexOf('<x-dc>'), b = src.lastIndexOf('</x-dc>');
      var inner = src.slice(a + 6, b)
        .replace(/<sc-(for|if)\b/g, '<template data-sc="$1"').replace(/<\/sc-(for|if)>/g, '</template>');
      var tpl = document.createElement('template'); tpl.innerHTML = inner;
      var root = tpl.content;
      var helm = root.querySelector('helmet');
      if (helm) Array.prototype.slice.call(helm.childNodes).forEach(function (n) {
        if (n.nodeType !== 1) return; var tg = n.tagName.toLowerCase();
        if (tg === 'link') { var l = document.createElement('link'); Array.prototype.forEach.call(n.attributes, function (at) { l.setAttribute(at.name, at.value); }); document.head.appendChild(l); }
        else if (tg === 'style') { var s = document.createElement('style'); s.textContent = n.textContent; document.head.appendChild(s); }
      });
      var scr = document.querySelector('script[data-dc-script]');
      var code = scr ? scr.textContent : 'class Component extends DCLogic{renderVals(){return {}}}';
      var defaults = {};
      try { var dp = JSON.parse(scr.getAttribute('data-props') || '{}'); Object.keys(dp).forEach(function (k) { if (k[0] !== '$' && dp[k] && 'default' in dp[k]) defaults[k] = dp[k]['default']; }); } catch (e) {}
      function DCLogic(props) { React.Component.call(this, props); }
      DCLogic.prototype = Object.create(React.Component.prototype);
      DCLogic.prototype.constructor = DCLogic;
      DCLogic.prototype.renderVals = function () { return {}; };
      DCLogic.prototype.render = function () {
        var vals = this.renderVals() || {};
        return React.createElement(React.Fragment, null, keyed(buildChildren(root, [vals])));
      };
      Object.setPrototypeOf(DCLogic, React.Component);
      var Comp = new Function('DCLogic', 'React', code + '\n;return Component;')(DCLogic, React);
      var q = new URLSearchParams(location.search), ov = {};
      q.forEach(function (v, k) { ov[k] = v === '0' || v === 'false' ? false : v === '1' || v === 'true' ? true : v; });
      if (Object.keys(ov).length) {
        var Base = Comp;
        Comp = class extends Base { constructor(p) { super(p); this.state = Object.assign({}, this.state || {}, ov); } };
      }
      var old = document.querySelector('x-dc'); var mount = document.createElement('div'); mount.id = 'dc-root';
      if (old) old.parentNode.replaceChild(mount, old); else document.body.appendChild(mount);
      ReactDOM.createRoot(mount).render(React.createElement(Comp, defaults));
    }).catch(function (e) { document.body.insertAdjacentHTML('afterbegin', '<pre style="color:#b00;white-space:pre-wrap">Erro ao carregar: ' + String(e && e.stack || e) + '</pre>'); console.error(e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
