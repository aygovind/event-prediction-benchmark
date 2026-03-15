document.addEventListener('DOMContentLoaded', () => {
    const eventList = document.getElementById('eventList');
    const welcomeView = document.getElementById('welcomeView');
    const eventDetailView = document.getElementById('eventDetailView');
    
    const overlays = {
        create: document.getElementById('createEventOverlay'),
        prediction: document.getElementById('addPredictionOverlay'),
        outcome: document.getElementById('setOutcomeOverlay')
    };

    let currentEventId = null;

    // --- State Management ---
    
    async function loadEvents() {
        const response = await fetch('/api/events');
        const events = await response.json();
        
        eventList.innerHTML = events.map(event => `
            <div class="event-item ${currentEventId === event.id ? 'active' : ''}" onclick="window.selectEvent(${event.id})">
                <div class="event-details">
                    <span class="title">${event.title}</span>
                    <span class="date">${new Date(event.event_date).toLocaleDateString()}</span>
                </div>
                <button class="delete-icon-btn" onclick="window.handleDelete(event, ${event.id})">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                </button>
            </div>
        `).join('');
    }

    window.handleDelete = async (e, id) => {
        e.stopPropagation();
        if (confirm('Are you sure you want to delete this event? This action cannot be undone.')) {
            const response = await fetch(`/api/events/${id}`, { method: 'DELETE' });
            if (response.ok) {
                if (currentEventId === id) {
                    currentEventId = null;
                    eventDetailView.style.display = 'none';
                    welcomeView.style.display = 'block';
                }
                loadEvents();
            }
        }
    };

    window.selectEvent = async (id) => {
        currentEventId = id;
        const response = await fetch(`/api/events/${id}`);
        const data = await response.json();
        const event = data.event;
        const predictions = data.predictions;

        welcomeView.style.display = 'none';
        eventDetailView.style.display = 'block';

        document.getElementById('viewTitle').textContent = event.title;
        document.getElementById('viewMeta').textContent = `${event.category} • ${new Date(event.event_date).toLocaleDateString()}`;
        document.getElementById('viewPrompt').textContent = event.prompt;
        document.getElementById('targetEventId').value = event.id;

        // Populate Predictions
        const predictionsList = document.getElementById('predictionsList');
        if (predictions.length === 0) {
            predictionsList.innerHTML = '<p style="color: var(--text-secondary);">No predictions logged yet.</p>';
        } else {
            predictionsList.innerHTML = predictions.map(p => {
                let statusBadge = '';
                if (event.outcome) {
                    const isCorrect = p.prediction.trim().toLowerCase() === event.outcome.trim().toLowerCase();
                    statusBadge = isCorrect 
                        ? '<span class="prediction-badge badge-correct">Correct</span>' 
                        : '<span class="prediction-badge badge-incorrect">Incorrect</span>';
                }

                return `
                    <div class="prediction-card ${p.is_user ? 'user' : ''}">
                        <div class="model-info">
                            <span class="model-name">${p.model_name} ${p.is_user ? '(YOU)' : ''}</span>
                            ${statusBadge}
                        </div>
                        <div class="prediction-text">${p.prediction}</div>
                        <p class="reasoning">${p.reasoning}</p>
                    </div>
                `;
            }).join('');
        }

        // Outcome Handling
        const outcomeDisplay = document.getElementById('outcomeDisplay');
        const setOutcomeBtn = document.getElementById('setOutcomeBtn');
        if (event.outcome) {
            outcomeDisplay.style.display = 'block';
            document.getElementById('outcomeText').textContent = event.outcome;
            setOutcomeBtn.style.display = 'none';
        } else {
            outcomeDisplay.style.display = 'none';
            setOutcomeBtn.style.display = 'block';
        }

        loadEvents(); // Refresh sidebar to show active state
    };

    // --- Modal Handling ---

    document.getElementById('showCreateModal').onclick = () => overlays.create.style.display = 'flex';
    document.getElementById('showAddPrediction').onclick = () => overlays.prediction.style.display = 'flex';
    document.getElementById('setOutcomeBtn').onclick = () => overlays.outcome.style.display = 'flex';

    document.querySelectorAll('.closeModal').forEach(btn => {
        btn.onclick = () => {
            Object.values(overlays).forEach(o => o.style.display = 'none');
        };
    });

    // --- Form Submissions ---

    document.getElementById('createEventForm').onsubmit = async (e) => {
        e.preventDefault();
        const data = {
            title: document.getElementById('eventTitle').value,
            category: document.getElementById('eventCategory').value,
            prompt: document.getElementById('eventPrompt').value,
            event_date: document.getElementById('eventDate').value
        };

        const response = await fetch('/api/events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (response.ok) {
            overlays.create.style.display = 'none';
            document.getElementById('createEventForm').reset();
            loadEvents();
        }
    };

    document.getElementById('addPredictionForm').onsubmit = async (e) => {
        e.preventDefault();
        const data = {
            event_id: parseInt(document.getElementById('targetEventId').value),
            model_name: document.getElementById('modelName').value,
            prediction: document.getElementById('modelPrediction').value,
            reasoning: document.getElementById('modelReasoning').value,
            is_user: document.getElementById('isUser').checked
        };

        const response = await fetch('/api/predictions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });

        if (response.ok) {
            overlays.prediction.style.display = 'none';
            document.getElementById('addPredictionForm').reset();
            window.selectEvent(currentEventId);
        }
    };

    document.getElementById('setOutcomeForm').onsubmit = async (e) => {
        e.preventDefault();
        const outcome = document.getElementById('finalOutcomeText').value;

        const response = await fetch(`/api/events/${currentEventId}/outcome`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(outcome)
        });

        if (response.ok) {
            overlays.outcome.style.display = 'none';
            document.getElementById('setOutcomeForm').reset();
            window.selectEvent(currentEventId);
        }
    };

    // Initial Load
    loadEvents();
});
