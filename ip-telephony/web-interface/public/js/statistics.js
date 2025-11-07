// Статистика и аналитика звонков

class StatisticsManager {
    constructor() {
        this.charts = {};
        this.dateRange = {
            start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 дней назад
            end: new Date()
        };
        this.init();
    }

    init() {
        this.bindEvents();
        this.initDatePicker();
        this.loadStatistics();
    }

    bindEvents() {
        // Обновление статистики
        const refreshBtn = document.getElementById('refresh-stats');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                this.loadStatistics();
            });
        }

        // Экспорт данных
        const exportBtn = document.getElementById('export-stats');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                this.exportStatistics();
            });
        }

        // Фильтры периода
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('period-filter')) {
                this.setPeriod(e.target.dataset.period);
            }
        });

        // Переключение типа графика
        const chartTypeSelect = document.getElementById('chart-type');
        if (chartTypeSelect) {
            chartTypeSelect.addEventListener('change', (e) => {
                this.updateChartType(e.target.value);
            });
        }
    }

    initDatePicker() {
        const startDate = document.getElementById('start-date');
        const endDate = document.getElementById('end-date');

        if (startDate && endDate) {
            startDate.value = this.formatDate(this.dateRange.start);
            endDate.value = this.formatDate(this.dateRange.end);

            startDate.addEventListener('change', () => {
                this.dateRange.start = new Date(startDate.value);
                this.loadStatistics();
            });

            endDate.addEventListener('change', () => {
                this.dateRange.end = new Date(endDate.value);
                this.loadStatistics();
            });
        }
    }

    async loadStatistics() {
        try {
            asteriskManager.showLoading('statistics-content');

            const params = new URLSearchParams({
                start: this.dateRange.start.toISOString(),
                end: this.dateRange.end.toISOString()
            });

            const response = await fetch(`/api/statistics?${params}`);
            const data = await response.json();

            if (data.error) {
                throw new Error(data.error);
            }

            this.renderStatistics(data);
            this.renderCharts(data);

        } catch (error) {
            console.error('Ошибка загрузки статистики:', error);
            asteriskManager.showNotification('danger', 'Ошибка загрузки статистики');
        } finally {
            asteriskManager.hideLoading('statistics-content');
        }
    }

    renderStatistics(data) {
        // Общая статистика
        const totalCalls = document.getElementById('total-calls');
        const successfulCalls = document.getElementById('successful-calls');
        const failedCalls = document.getElementById('failed-calls');
        const avgDuration = document.getElementById('avg-duration');
        const totalDuration = document.getElementById('total-duration');

        if (totalCalls) totalCalls.textContent = data.totalCalls || 0;
        if (successfulCalls) successfulCalls.textContent = data.successfulCalls || 0;
        if (failedCalls) failedCalls.textContent = data.failedCalls || 0;
        if (avgDuration) avgDuration.textContent = this.formatDuration(data.avgDuration || 0);
        if (totalDuration) totalDuration.textContent = this.formatDuration(data.totalDuration || 0);

        // Топ направлений
        this.renderTopDestinations(data.topDestinations || []);

        // Активность по часам
        this.renderHourlyActivity(data.hourlyActivity || []);

        // Качество связи
        this.renderQualityMetrics(data.qualityMetrics || {});
    }

    renderTopDestinations(destinations) {
        const container = document.getElementById('top-destinations');
        if (!container) return;

        if (destinations.length === 0) {
            container.innerHTML = '<div class="text-muted">Нет данных</div>';
            return;
        }

        let html = '';
        destinations.forEach((dest, index) => {
            const percentage = destinations.length > 0 ? (dest.calls / destinations[0].calls * 100) : 0;
            
            html += `
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <div>
                        <strong>${dest.destination}</strong>
                        <br><small class="text-muted">${dest.calls} звонков</small>
                    </div>
                    <div class="text-end">
                        <span class="badge bg-primary">${dest.duration}</span>
                        <div class="progress mt-1" style="width: 100px; height: 4px;">
                            <div class="progress-bar" style="width: ${percentage}%"></div>
                        </div>
                    </div>
                </div>
            `;
        });

        container.innerHTML = html;
    }

    renderHourlyActivity(activity) {
        const container = document.getElementById('hourly-activity');
        if (!container) return;

        if (activity.length === 0) {
            container.innerHTML = '<div class="text-muted">Нет данных</div>';
            return;
        }

        let html = '<div class="row">';
        activity.forEach(hour => {
            const intensity = Math.min(hour.calls / 10, 1); // Нормализация до 1
            const opacity = 0.2 + (intensity * 0.8); // От 0.2 до 1.0
            
            html += `
                <div class="col-1 text-center mb-2">
                    <div class="activity-bar" 
                         style="height: ${20 + intensity * 30}px; 
                                background-color: rgba(0, 123, 255, ${opacity}); 
                                border-radius: 2px;"
                         title="${hour.hour}:00 - ${hour.calls} звонков">
                    </div>
                    <small>${hour.hour}</small>
                </div>
            `;
        });
        html += '</div>';

        container.innerHTML = html;
    }

    renderQualityMetrics(metrics) {
        const container = document.getElementById('quality-metrics');
        if (!container) return;

        const asr = metrics.asr || 0; // Answer Seizure Ratio
        const acd = metrics.acd || 0; // Average Call Duration
        const pdd = metrics.pdd || 0; // Post Dial Delay

        container.innerHTML = `
            <div class="row">
                <div class="col-md-4">
                    <div class="text-center">
                        <h4 class="text-success">${asr.toFixed(1)}%</h4>
                        <p class="text-muted">ASR (Успешность)</p>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="text-center">
                        <h4 class="text-info">${this.formatDuration(acd)}</h4>
                        <p class="text-muted">ACD (Средняя длительность)</p>
                    </div>
                </div>
                <div class="col-md-4">
                    <div class="text-center">
                        <h4 class="text-warning">${pdd.toFixed(1)}s</h4>
                        <p class="text-muted">PDD (Задержка соединения)</p>
                    </div>
                </div>
            </div>
        `;
    }

    renderCharts(data) {
        this.renderCallsChart(data.callsOverTime || []);
        this.renderDirectionsChart(data.directionStats || []);
        this.renderDurationChart(data.durationStats || []);
    }

    renderCallsChart(timeData) {
        const ctx = document.getElementById('calls-chart');
        if (!ctx) return;

        // Уничтожаем предыдущий график
        if (this.charts.calls) {
            this.charts.calls.destroy();
        }

        const labels = timeData.map(item => this.formatDate(new Date(item.date)));
        const callsData = timeData.map(item => item.calls);
        const successData = timeData.map(item => item.successful);

        this.charts.calls = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Всего звонков',
                    data: callsData,
                    borderColor: 'rgb(75, 192, 192)',
                    backgroundColor: 'rgba(75, 192, 192, 0.2)',
                    tension: 0.1
                }, {
                    label: 'Успешные звонки',
                    data: successData,
                    borderColor: 'rgb(54, 162, 235)',
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    tension: 0.1
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'top',
                    },
                    title: {
                        display: true,
                        text: 'Динамика звонков'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    renderDirectionsChart(directionData) {
        const ctx = document.getElementById('directions-chart');
        if (!ctx) return;

        if (this.charts.directions) {
            this.charts.directions.destroy();
        }

        const labels = directionData.map(item => item.direction);
        const data = directionData.map(item => item.calls);
        const colors = this.generateColors(labels.length);

        this.charts.directions = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'right',
                    },
                    title: {
                        display: true,
                        text: 'Распределение по направлениям'
                    }
                }
            }
        });
    }

    renderDurationChart(durationData) {
        const ctx = document.getElementById('duration-chart');
        if (!ctx) return;

        if (this.charts.duration) {
            this.charts.duration.destroy();
        }

        const labels = durationData.map(item => item.range);
        const data = durationData.map(item => item.count);

        this.charts.duration = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Количество звонков',
                    data: data,
                    backgroundColor: 'rgba(153, 102, 255, 0.6)',
                    borderColor: 'rgb(153, 102, 255)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        display: false
                    },
                    title: {
                        display: true,
                        text: 'Распределение по длительности'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    setPeriod(period) {
        const now = new Date();
        
        switch (period) {
            case 'today':
                this.dateRange.start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                this.dateRange.end = now;
                break;
            case 'week':
                this.dateRange.start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                this.dateRange.end = now;
                break;
            case 'month':
                this.dateRange.start = new Date(now.getFullYear(), now.getMonth(), 1);
                this.dateRange.end = now;
                break;
            case 'quarter':
                const quarter = Math.floor(now.getMonth() / 3);
                this.dateRange.start = new Date(now.getFullYear(), quarter * 3, 1);
                this.dateRange.end = now;
                break;
        }

        // Обновляем поля даты
        const startDate = document.getElementById('start-date');
        const endDate = document.getElementById('end-date');
        
        if (startDate) startDate.value = this.formatDate(this.dateRange.start);
        if (endDate) endDate.value = this.formatDate(this.dateRange.end);

        this.loadStatistics();
    }

    async exportStatistics() {
        try {
            const params = new URLSearchParams({
                start: this.dateRange.start.toISOString(),
                end: this.dateRange.end.toISOString(),
                format: 'csv'
            });

            const response = await fetch(`/api/statistics/export?${params}`);
            
            if (!response.ok) {
                throw new Error('Ошибка экспорта');
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `statistics_${this.formatDate(this.dateRange.start)}_${this.formatDate(this.dateRange.end)}.csv`;
            a.click();
            window.URL.revokeObjectURL(url);

            asteriskManager.showNotification('success', 'Статистика экспортирована');

        } catch (error) {
            asteriskManager.showNotification('danger', `Ошибка экспорта: ${error.message}`);
        }
    }

    updateChartType(type) {
        // Обновление типа графика для главного чарта
        if (this.charts.calls) {
            this.charts.calls.config.type = type;
            this.charts.calls.update();
        }
    }

    formatDate(date) {
        return date.toISOString().split('T')[0];
    }

    formatDuration(seconds) {
        if (seconds < 60) {
            return `${seconds}с`;
        } else if (seconds < 3600) {
            const minutes = Math.floor(seconds / 60);
            const secs = seconds % 60;
            return `${minutes}м ${secs}с`;
        } else {
            const hours = Math.floor(seconds / 3600);
            const minutes = Math.floor((seconds % 3600) / 60);
            return `${hours}ч ${minutes}м`;
        }
    }

    generateColors(count) {
        const colors = [
            'rgba(255, 99, 132, 0.8)',
            'rgba(54, 162, 235, 0.8)',
            'rgba(255, 205, 86, 0.8)',
            'rgba(75, 192, 192, 0.8)',
            'rgba(153, 102, 255, 0.8)',
            'rgba(255, 159, 64, 0.8)',
            'rgba(199, 199, 199, 0.8)',
            'rgba(83, 102, 255, 0.8)'
        ];

        // Если нужно больше цветов, генерируем случайные
        while (colors.length < count) {
            const r = Math.floor(Math.random() * 255);
            const g = Math.floor(Math.random() * 255);
            const b = Math.floor(Math.random() * 255);
            colors.push(`rgba(${r}, ${g}, ${b}, 0.8)`);
        }

        return colors.slice(0, count);
    }
}

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    if (window.location.pathname.includes('/statistics')) {
        // Проверяем наличие Chart.js
        if (typeof Chart !== 'undefined') {
            window.statisticsManager = new StatisticsManager();
        } else {
            console.error('Chart.js не загружен');
        }
    }
});