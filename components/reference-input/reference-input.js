// One instance per studio page. The host supplies a same-origin JSON client.
function createReferenceInput(root, request, notify, key, limit = 10) {
  let items = JSON.parse(localStorage.getItem(key) || '[]');
  let busy = false;
  let revision = 0;
  const missing = new Set();
  root.classList.add('reference-input');
  root.innerHTML = `
    <div class="row"><strong>参考图 <small></small></strong><button type="button">＋ 添加图片</button></div>
    <input type="file" accept="image/*" multiple hidden>
    <div class="refList"></div>
    <div class="tip" role="status"></div>`;
  const pick = root.querySelector('input');
  const list = root.querySelector('.refList');
  const add = root.querySelector('button');
  const status = root.querySelector('.tip');

  function persist() {
    localStorage.setItem(key, JSON.stringify(items));
  }
  function message() {
    if (limit === 0) return '当前模型不支持参考图';
    if (items.length > limit) return '请将参考图减少到 ' + limit + ' 张以内';
    if (items.some(r => missing.has(r.file))) return '图片缺失，请移除后重新添加';
    return '';
  }
  function draw() {
    list.replaceChildren();
    root.querySelector('small').textContent = items.length + ' / ' + limit;
    add.disabled = busy || items.length >= limit;
    add.textContent = busy ? '上传中…' : '＋ 添加图片';
    status.textContent = message() || '拖入或粘贴图片 · 每张可单独填写参考对象';
    items.forEach((item, i) => {
      const row = document.createElement('div');
      row.innerHTML = `<img><label>图${i + 1}<input maxlength="300" placeholder="参考对象和用途（选填）"></label>
        <button type="button" title="上移">↑</button><button type="button" title="移除">×</button>`;
      const img = row.querySelector('img');
      img.alt = '图' + (i + 1);
      img.onerror = () => {
        if (!list.contains(row)) return;
        img.alt = '已丢失';
        missing.add(item.file);
        status.textContent = message();
      };
      img.src = '/ref?file=' + encodeURIComponent(item.file);
      const field = row.querySelector('input');
      field.value = item.label || '';
      field.oninput = () => { item.label = field.value; persist(); };
      const [up, remove] = row.querySelectorAll('button');
      up.disabled = !i || busy;
      remove.disabled = busy;
      up.setAttribute('aria-label', '上移图' + (i + 1));
      remove.setAttribute('aria-label', '移除图' + (i + 1));
      up.onclick = () => {
        [items[i - 1], items[i]] = [items[i], items[i - 1]];
        persist();
        draw();
      };
      remove.onclick = () => { items.splice(i, 1); persist(); draw(); };
      list.append(row);
    });
  }

  async function upload(files) {
    if (busy) return notify('请等待本次上传完成');
    const pics = [...files].filter(f => f.type.startsWith('image/'));
    if (!pics.length) return notify('请选择图片文件');
    if (!limit || pics.length + items.length > limit) return notify('最多添加 ' + limit + ' 张图');
    const token = ++revision;
    busy = true;
    draw();
    try {
      for (const f of pics) {
        if (f.size > 20 * 1024 * 1024) throw Error('每张图片最大 20 MB');
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(f);
        });
        if (token !== revision) return;
        const result = await request('/ref', {data});
        if (token !== revision) return;
        missing.delete(result.file);
        items.push({file: result.file, label: ''});
        persist();
      }
    } catch (error) {
      if (token === revision) notify(error.message);
    } finally {
      if (token === revision) { busy = false; draw(); }
    }
  }

  add.onclick = () => pick.click();
  pick.onchange = () => { upload(pick.files); pick.value = ''; };
  root.ondragover = e => e.preventDefault();
  root.ondrop = e => { e.preventDefault(); upload(e.dataTransfer.files); };
  function paste(e) {
    if (e.clipboardData?.files.length) { e.preventDefault(); upload(e.clipboardData.files); }
  }
  document.addEventListener('paste', paste);
  draw();
  return {
    get() {
      if (busy || (items.length && message())) { notify(busy ? '请等待参考图上传完成' : message()); return null; }
      return structuredClone(items);
    },
    set(data) {
      revision++;
      busy = false;
      missing.clear();
      items = structuredClone(data || []);
      persist();
      draw();
    },
    destroy() {
      revision++;
      document.removeEventListener('paste', paste);
      root.ondragover = root.ondrop = null;
      root.replaceChildren();
    }
  };
}
