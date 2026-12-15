import { signedFetch } from './device.js';

export async function requestNotes(
  method = 'GET',
  id = null,
  body = null
) {
  const path = id
    ? `/api/notes/${encodeURIComponent(id)}`
    : '/api/notes';

  const response = await signedFetch(
    method,
    path,
    body
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || `HTTP ${response.status}`
    );
  }

  return data;
}

export async function renderNotes(list) {
  const data = await requestNotes();
  list.replaceChildren();

  if (data.notes.length === 0) {
    const empty = document.createElement('li');
    empty.textContent = '등록된 메모가 없습니다.';
    list.append(empty);
    return;
  }

  for (const note of data.notes) {
    const item = document.createElement('li');
    const title = document.createElement('strong');
    const content = document.createElement('span');
    const actions = document.createElement('div');
    const edit = document.createElement('button');
    const remove = document.createElement('button');

    title.textContent = note.title;
    content.textContent = note.body;
    edit.textContent = '수정';
    remove.textContent = '삭제';

    actions.style.cssText = 'display:flex;gap:8px;margin-top:12px';
    remove.style.background = '#b91c1c';

    edit.addEventListener('click', async () => {
      const newTitle = prompt('메모 제목', note.title);
      if (newTitle === null) return;

      const newBody = prompt('메모 내용', note.body);
      if (newBody === null) return;

      try {
        await requestNotes('PUT', note.id, {
          title: newTitle,
          body: newBody
        });
        await renderNotes(list);
      } catch (error) {
        alert(error.message);
      }
    });

    remove.addEventListener('click', async () => {
      if (!confirm('이 메모를 삭제하시겠습니까?')) return;

      try {
        await requestNotes('DELETE', note.id);
        await renderNotes(list);
      } catch (error) {
        alert(error.message);
      }
    });

    actions.append(edit, remove);
    item.append(title, content, actions);
    list.append(item);
  }
}