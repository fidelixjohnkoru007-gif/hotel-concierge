const roomImages = {
  'Standard Room': 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=700&q=80',
  'Deluxe Room': 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=700&q=80',
  'Executive Suite': 'https://images.unsplash.com/photo-1591088398332-8a7791972843?auto=format&fit=crop&w=700&q=80',
  'Presidential Suite': 'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=700&q=80'
};

let rooms = [
  { name: 'Standard Room', price: 45000, capacity: '2 guests', size: '28 m²', available: true },
  { name: 'Deluxe Room', price: 75000, capacity: '2 guests', size: '36 m²', available: true },
  { name: 'Executive Suite', price: 120000, capacity: '3 guests', size: '52 m²', available: false },
  { name: 'Presidential Suite', price: 250000, capacity: '4 guests', size: '88 m²', available: true }
];

const bookings = [
  { guest: 'Olivia Bennett', email: 'olivia.b@email.com', phone: '+234 803 456 7890', country: 'United Kingdom', initials: 'OB', room: 'Deluxe Room', checkIn: 'Oct 22, 2024', checkOut: 'Oct 25, 2024', amount: 225000, status: 'Confirmed' },
  { guest: 'Kwame Asante', email: 'kwame.a@email.com', phone: '+233 24 567 8901', country: 'Ghana', initials: 'KA', room: 'Executive Suite', checkIn: 'Oct 22, 2024', checkOut: 'Oct 27, 2024', amount: 600000, status: 'Checked in' },
  { guest: 'Isabella Rossi', email: 'isabella.r@email.com', phone: '+39 340 123 4567', country: 'Italy', initials: 'IR', room: 'Presidential Suite', checkIn: 'Oct 23, 2024', checkOut: 'Oct 26, 2024', amount: 750000, status: 'Pending' },
  { guest: 'Chidi Okafor', email: 'chidi.o@email.com', phone: '+234 812 345 6789', country: 'Nigeria', initials: 'CO', room: 'Standard Room', checkIn: 'Oct 24, 2024', checkOut: 'Oct 26, 2024', amount: 90000, status: 'Confirmed' },
  { guest: 'Amina Diallo', email: 'amina.d@email.com', phone: '+221 77 123 4567', country: 'Senegal', initials: 'AD', room: 'Deluxe Room', checkIn: 'Oct 25, 2024', checkOut: 'Oct 28, 2024', amount: 225000, status: 'Pending' }
];

const chats = [
  { name: 'Olivia Bennett', initials: 'OB', time: '2m', message: 'Thank you, that sounds perfect!' },
  { name: 'Kwame Asante', initials: 'KA', time: '18m', message: 'Could I arrange an airport pickup?' },
  { name: 'Isabella Rossi', initials: 'IR', time: '1h', message: 'I just completed the payment.' },
  { name: 'Chidi Okafor', initials: 'CO', time: '3h', message: 'What time is breakfast served?' }
];

const money = value => `₦${Number(value).toLocaleString('en-NG')}`;
const initialsFor = name => name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
let toastTimer;

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function statusClass(status) {
  return status.toLowerCase().replace(/\s+/g, '');
}

function bookingRow(booking, includeAmount = false) {
  return `<tr>
    <td><div class="guest-cell"><span class="guest-avatar">${booking.initials || initialsFor(booking.guest)}</span><span><strong>${booking.guest}</strong><small>${booking.email}</small></span></div></td>
    <td>${booking.room}</td><td>${booking.checkIn}</td>${includeAmount ? `<td>${booking.checkOut}</td><td><strong>${money(booking.amount)}</strong></td>` : ''}
    <td><span class="status ${statusClass(booking.status)}">${booking.status}</span></td>${includeAmount ? '' : '<td>···</td>'}
  </tr>`;
}

function roomCard(room, index, actions = false) {
  const image = roomImages[room.name] || roomImages['Standard Room'];
  return `<article class="room-card">
    <div class="room-image" style="background-image:url('${image}')"><span class="room-tag">${room.available ? 'Available' : 'Occupied'}</span>${actions ? `<button class="room-more" data-room-menu="${index}" aria-label="Room actions">···</button>` : ''}</div>
    <div class="room-body"><h3 class="room-title">${room.name}</h3><div class="room-meta"><span>♙ ${room.capacity}</span><span>⌗ ${room.size}</span></div>
      <div class="room-bottom"><span class="room-price">${money(room.price)} <small>/ night</small></span>${actions ? `<span class="room-actions"><button class="room-action" data-edit-room="${index}">Edit</button><button class="room-action delete" data-delete-room="${index}">Delete</button></span>` : `<span class="room-availability ${room.available ? '' : 'busy'}">${room.available ? '● Ready' : '● In use'}</span>`}</div>
    </div>
  </article>`;
}

function renderDashboard() {
  document.getElementById('stat-bookings').textContent = '24';
  document.getElementById('stat-revenue').textContent = '₦1.84M';
  document.getElementById('stat-occupied').innerHTML = '36<small> / 48</small>';
  document.getElementById('stat-available').textContent = '12';
  document.getElementById('occupancy-bar').style.width = '75%';
  document.getElementById('occupancy-label').textContent = '75% occupancy';
  document.getElementById('recent-bookings').innerHTML = bookings.slice(0, 4).map(booking => bookingRow(booking)).join('');
  document.getElementById('dashboard-rooms').innerHTML = rooms.map(room => roomCard(room, 0)).join('');
  document.getElementById('booking-count').textContent = bookings.length;
}

function renderBookings(filter = '') {
  const match = filter.trim().toLowerCase();
  const filtered = bookings.filter(booking => [booking.guest, booking.room, booking.status].some(value => value.toLowerCase().includes(match)));
  document.getElementById('all-bookings').innerHTML = filtered.length
    ? filtered.map(booking => bookingRow(booking, true)).join('')
    : '<tr class="empty-row"><td colspan="6">No bookings match your search.</td></tr>';
}

function renderRooms() {
  document.getElementById('all-rooms').innerHTML = rooms.map((room, index) => roomCard(room, index, true)).join('');
}

function renderGuests(filter = '') {
  const unique = [...new Map(bookings.map(booking => [booking.phone, booking])).values()]
    .filter(guest => `${guest.guest} ${guest.email} ${guest.country}`.toLowerCase().includes(filter.trim().toLowerCase()));
  document.getElementById('guest-list').innerHTML = unique.length
    ? unique.map(guest => `<tr><td><div class="guest-cell"><span class="guest-avatar">${guest.initials || initialsFor(guest.guest)}</span><strong>${guest.guest}</strong></div></td><td>${guest.email}</td><td>${guest.phone}</td><td>${guest.country}</td><td>${bookings.filter(booking => booking.phone === guest.phone).length}</td></tr>`).join('')
    : '<tr class="empty-row"><td colspan="5">No guests match your search.</td></tr>';
}

function renderChats() {
  document.getElementById('chat-threads').innerHTML = chats.map((chat, index) => `<article class="chat-thread ${index === 0 ? 'active' : ''}"><span class="guest-avatar">${chat.initials}</span><div><strong>${chat.name}</strong><p>${chat.message}</p></div><small>${chat.time}</small></article>`).join('');
}

function navigate(page) {
  document.querySelectorAll('.page-view').forEach(view => view.classList.toggle('active', view.id === `page-${page}`));
  document.querySelectorAll('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.page === page));
  const selected = document.querySelector(`.nav-item[data-page="${page}"]`);
  document.getElementById('page-title').textContent = page === 'dashboard' ? 'Overview' : selected?.textContent.trim() || 'Overview';
  document.getElementById('sidebar').classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function addRoom(existingIndex = -1) {
  const current = existingIndex >= 0 ? rooms[existingIndex] : { name: '', price: '' };
  const name = window.prompt('Room name:', current.name);
  if (name === null || !name.trim()) return;
  const price = Number(window.prompt('Price per night (NGN):', current.price));
  if (!Number.isFinite(price) || price <= 0) {
    showToast('Enter a valid room price.');
    return;
  }
  const room = { ...current, name: name.trim(), price };
  if (existingIndex >= 0) rooms[existingIndex] = room;
  else rooms.push(room);
  renderRooms();
  renderDashboard();
  showToast(existingIndex >= 0 ? 'Room details updated.' : 'Room added to your collection.');
}

document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', event => {
  event.preventDefault();
  navigate(button.dataset.page);
}));

document.getElementById('mobile-menu').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
document.getElementById('booking-search').addEventListener('input', event => renderBookings(event.target.value));
document.getElementById('guest-search').addEventListener('input', event => renderGuests(event.target.value));
document.getElementById('add-room').addEventListener('click', () => addRoom());
document.getElementById('add-booking').addEventListener('click', () => showToast('Connect your booking flow to create live reservations.'));
document.getElementById('all-rooms').addEventListener('click', event => {
  const edit = event.target.closest('[data-edit-room]');
  const remove = event.target.closest('[data-delete-room]');
  if (edit) addRoom(Number(edit.dataset.editRoom));
  if (remove) {
    const index = Number(remove.dataset.deleteRoom);
    if (window.confirm(`Delete ${rooms[index].name}?`)) {
      rooms.splice(index, 1);
      renderRooms();
      renderDashboard();
      showToast('Room removed.');
    }
  }
});
document.getElementById('save-settings').addEventListener('click', () => showToast('Your hotel settings have been saved.'));
document.getElementById('settings-test').addEventListener('click', () => showToast('Demo mode: connect WhatsApp credentials on the backend to send messages.'));
document.getElementById('chat-settings').addEventListener('click', () => navigate('settings'));
document.getElementById('support-button').addEventListener('click', () => showToast('Contact support at support@hotelconcierge.pro'));

document.getElementById('today-label').textContent = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
document.querySelector('.eyebrow').innerHTML = `<span class="gold-line"></span> ${new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()).toUpperCase()}`;
renderDashboard();
renderBookings();
renderRooms();
renderGuests();
renderChats();
