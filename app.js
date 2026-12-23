const API_URL = 'https://api.sampleapis.com/recipes/recipes';
const PLACEHOLDER = 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=900&q=80';
let recipesCache = [];

async function getRecipes() {
  if (recipesCache.length) return recipesCache;
  const response = await fetch(API_URL);
  if (!response.ok) throw new Error('Не удалось загрузить рецепты');
  recipesCache = await response.json();
  return recipesCache;
}
function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function shortText(value = '', max = 105) {
  const clean = String(value).replace(/\s+/g, ' ').trim();
  return clean.length > max ? clean.slice(0, max).trim() + '…' : clean;
}
function recipeImage(recipe) {
  return recipe.photoUrl || PLACEHOLDER;
}
function getFavorites() {
  try { return JSON.parse(localStorage.getItem('violetFavorites') || '[]'); }
  catch { return []; }
}
function saveFavorites(ids) {
  localStorage.setItem('violetFavorites', JSON.stringify(ids));
  updateFavoriteCounters();
}
function updateFavoriteCounters() {
  const count = getFavorites().length;
  document.querySelectorAll('.fav-count').forEach(el => el.textContent = count);
}
function isFavorite(id) { return getFavorites().includes(Number(id)); }
function cardTemplate(recipe) {
  const id = Number(recipe.id);
  const title = escapeHTML(recipe.title || 'Без названия');
  const course = escapeHTML(recipe.course || 'Рецепт');
  const time = Number(recipe.totalTime) || ((Number(recipe.prepTime) || 0) + (Number(recipe.cookTime) || 0));
  const image = escapeHTML(recipeImage(recipe));
  return `<article class="recipe-card">
    <a class="card-image" href="recipe.html?id=${id}">
      <img src="${image}" alt="${title}" loading="lazy" onerror="this.src='${PLACEHOLDER}'">
      <span class="card-course">${course}</span>
    </a>
    <button class="favorite-btn ${isFavorite(id) ? 'is-favorite' : ''}" data-favorite="${id}" aria-label="Добавить в избранное">${isFavorite(id) ? '♥' : '♡'}</button>
    <div class="card-body">
      <div class="card-meta"><span>◷ ${time ? `${time} мин.` : 'Время не указано'}</span><span>♧ ${Number(recipe.servings) || '—'} порц.</span></div>
      <h3>${title}</h3>
      <div class="card-bottom"><a href="recipe.html?id=${id}">Открыть рецепт →</a><span>${escapeHTML(recipe.cuisine || 'Домашняя кухня')}</span></div>
    </div>
  </article>`;
}
function bindFavoriteButtons() {
  document.querySelectorAll('[data-favorite]').forEach(button => {
    button.addEventListener('click', () => {
      const id = Number(button.dataset.favorite);
      let favorites = getFavorites();
      favorites = favorites.includes(id) ? favorites.filter(item => item !== id) : [...favorites, id];
      saveFavorites(favorites);
      button.classList.toggle('is-favorite', favorites.includes(id));
      button.textContent = favorites.includes(id) ? '♥' : '♡';
      if (document.getElementById('favorite-recipes') && !favorites.includes(id)) renderFavorites();
    });
  });
}
function renderCards(container, list) {
  if (!container) return;
  container.innerHTML = list.length ? list.map(cardTemplate).join('') : '<div class="empty-state">Пока здесь пусто. Попробуйте изменить поиск или добавить рецепт в избранное ♡</div>';
  bindFavoriteButtons();
}
async function renderHome() {
  const target = document.getElementById('featured-recipes');
  if (!target) return;
  try {
    const data = await getRecipes();
    renderCards(target, data.filter(item => item.photoUrl).slice(0, 3));
  } catch { target.innerHTML = '<div class="error-state">Не удалось загрузить рецепты. Проверьте подключение к интернету и обновите страницу.</div>'; }
}
let catalogData = [], visibleCount = 9;
function fillCourseOptions(data) {
  const select = document.getElementById('course-filter');
  if (!select) return;
  const courses = [...new Set(data.map(item => item.course).filter(Boolean))].sort();
  select.innerHTML = '<option value="">Все категории</option>' + courses.map(course => `<option value="${escapeHTML(course)}">${escapeHTML(course)}</option>`).join('');
  const requested = new URLSearchParams(location.search).get('course');
  if (requested && courses.includes(requested)) select.value = requested;
}
function applyCatalogFilters() {
  const course = document.getElementById('course-filter')?.value || '';
  const sort = document.getElementById('sort-filter')?.value || 'default';

  let filtered = catalogData.filter(recipe => {
    return !course || recipe.course === course;
  });

  // Сортировка по времени приготовления
  if (sort === 'quick') {
    filtered.sort((a, b) => {
      const timeA = Number(a.totalTime) ||
        ((Number(a.prepTime) || 0) + (Number(a.cookTime) || 0)) || 9999;

      const timeB = Number(b.totalTime) ||
        ((Number(b.prepTime) || 0) + (Number(b.cookTime) || 0)) || 9999;

      return timeA - timeB;
    });
  }

  const target = document.getElementById('all-recipes');

  if (target) {
    target.innerHTML = filtered.length
      ? filtered.slice(0, visibleCount).map(cardTemplate).join('')
      : '<div class="empty-state">Рецепты не найдены.</div>';

    bindFavoriteButtons();
  }

  const count = document.getElementById('results-count');
  if (count) count.textContent = `Найдено рецептов: ${filtered.length}`;

  const more = document.getElementById('load-more');
  if (more) more.hidden = visibleCount >= filtered.length;
}

async function renderCatalog() {
  if (!document.getElementById('all-recipes')) return;

  try {
    catalogData = await getRecipes();

    fillCourseOptions(catalogData);

    // Обработчик выбора категории
    document.getElementById('course-filter')?.addEventListener('change', () => {
      visibleCount = 9;
      applyCatalogFilters();
    });

    // Обработчик сортировки по времени
    document.getElementById('sort-filter')?.addEventListener('change', () => {
      visibleCount = 9;
      applyCatalogFilters();
    });

    // Кнопка загрузки дополнительных рецептов
    document.getElementById('load-more')?.addEventListener('click', () => {
      visibleCount += 9;
      applyCatalogFilters();
    });

    applyCatalogFilters();

  } catch {
    document.getElementById('all-recipes').innerHTML =
      '<div class="error-state">Не удалось загрузить каталог. Попробуйте обновить страницу.</div>';
  }
}
async function renderFavorites() {
  const target = document.getElementById('favorite-recipes');
  if (!target) return;
  try {
    const data = await getRecipes();
    const favorites = getFavorites();
    renderCards(target, data.filter(recipe => favorites.includes(Number(recipe.id))));
  } catch { target.innerHTML = '<div class="error-state">Не удалось загрузить избранное.</div>'; }
}
function splitLines(value) {
  return String(value || '').split(/\n+/).map(item => item.trim()).filter(Boolean);
}
async function renderRecipe() {
  const target = document.getElementById('recipe-detail');
  if (!target) return;
  const id = Number(new URLSearchParams(location.search).get('id'));
  if (!id) { target.innerHTML = '<div class="empty-state">Рецепт не найден. <a class="text-link" href="recipes.html">Вернуться в каталог →</a></div>'; return; }
  try {
    const data = await getRecipes();
    const recipe = data.find(item => Number(item.id) === id);
    if (!recipe) throw new Error('not found');
    const title = escapeHTML(recipe.title || 'Рецепт');
    const time = Number(recipe.totalTime) || ((Number(recipe.prepTime) || 0) + (Number(recipe.cookTime) || 0));
    const ingredients = splitLines(recipe.ingredients);
    const directions = splitLines(recipe.directions);
    target.innerHTML = `
      <a class="text-link" href="recipes.html">← Все рецепты</a>
      <section class="recipe-hero">
        <div class="recipe-hero-image"><img src="${escapeHTML(recipeImage(recipe))}" alt="${title}" onerror="this.src='${PLACEHOLDER}'"></div>
        <div class="recipe-hero-copy">
          <h1>${title}</h1>
          <div class="recipe-stats">
            <div class="stat"><strong>${time || '—'}${time ? ' мин.' : ''}</strong><span>Общее время</span></div>
            <div class="stat"><strong>${Number(recipe.servings) || '—'}</strong><span>Порций</span></div>
            <div class="stat"><strong>${Number(recipe.calories) || '—'}</strong><span>Ккал</span></div>
          </div>
          <div class="recipe-actions"><button class="button button-outline" id="detail-favorite">${isFavorite(id) ? '♥ В избранном' : '♡ В избранное'}</button></div>
        </div>
      </section>
      <section class="recipe-content">
        <div><h2>Ингредиенты</h2><ul class="ingredient-list">${ingredients.length ? ingredients.map(item => `<li>${escapeHTML(item)}</li>`).join('') : '<li>Ингредиенты не указаны в источнике.</li>'}</ul></div>
        <div><h2>Приготовление</h2><ol class="steps-list">${directions.length ? directions.map(item => `<li>${escapeHTML(item)}</li>`).join('') : '<li>Шаги приготовления не указаны в источнике.</li>'}</ol></div>
      </section>`;
    document.getElementById('detail-favorite').addEventListener('click', () => {
      let favorites = getFavorites();
      favorites = favorites.includes(id) ? favorites.filter(item => item !== id) : [...favorites, id];
      saveFavorites(favorites);
      document.getElementById('detail-favorite').textContent = favorites.includes(id) ? '♥ В избранном' : '♡ В избранное';
    });
  } catch { target.innerHTML = '<div class="error-state">Не удалось найти рецепт или загрузить данные. <a class="text-link" href="recipes.html">Вернуться в каталог →</a></div>'; }
}
document.addEventListener('DOMContentLoaded', () => {
  updateFavoriteCounters();
  const toggle = document.querySelector('.menu-toggle');
  toggle?.addEventListener('click', () => {
    const nav = document.querySelector('.main-nav');
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '✕' : '☰';
  });
  renderHome(); renderCatalog(); renderFavorites(); renderRecipe();
});