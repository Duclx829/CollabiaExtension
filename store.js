(function (global) {
    function BehaviorSubject() {
        const observers = new Set();

        let currentValue;
        let hasValue = false;
        let port = null;
        let initialized = false;

        this.ready = (async () => {
            try {
                const response = await fetch(
                    `${CDN_BASE_URL}@${CDNSHA}/store${MINIFIED ? '.min' : ''}.js`
                );

                if (!response.ok) {
                    throw new Error(`Failed to fetch worker: ${response.status}`);
                }

                const source = await response.text();

                const blob = new Blob([source], {
                    type: 'text/javascript'
                });

                const workerUrl = URL.createObjectURL(blob);

                const worker = new SharedWorker(workerUrl, {
                    name: 'DataWorker'
                });

                port = worker.port;

                port.onmessage = function (event) {
                    const { value } = event.data;

                    currentValue = value;
                    hasValue = true;

                    observers.forEach(callback => callback(currentValue));
                };

                port.start();
                port.postMessage({ action: 'SUBSCRIBE' });

                initialized = true;

                return true;
            } catch (error) {
                console.error('SharedWorker Error:', error);
                throw error;
            }
        })();

        this.next = function (value) {
            if (!initialized) {
                throw new Error('SharedWorker is not initialized. Await store.ready first.');
            }

            port.postMessage({
                action: 'NEXT',
                value
            });
        };

        this.getValue = function () {
            return currentValue;
        };

        this.subscribe = function (callback) {
            observers.add(callback);

            if (hasValue) {
                callback(currentValue);
            }

            return {
                unsubscribe: function () {
                    observers.delete(callback);
                }
            };
        };
    }

    global.store = new BehaviorSubject();
})(typeof globalThis !== 'undefined' ? globalThis : this);
