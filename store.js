(function (global) {
    async function BehaviorSubject() {
        try {
            const response = await fetch(`${CDN_BASE_URL}@${CDNSHA}/store${MINIFIED ? '.min' : ''}.js`);
            if (!response.ok)
                throw new Error(`Failed to fetch worker: ${response.status}`);

            const source = await response.text();
            const blob = new Blob([source], { type: 'text/javascript' });
            const workerUrl = URL.createObjectURL(blob);
            const worker = new SharedWorker('./data-worker.js', "DataWorker");
            const port = worker.port;
            const observers = new Set();

            let currentValue;
            let hasValue = false;

            port.onmessage = function (event) {
                const { value } = event.data;
                currentValue = value;
                hasValue = true;
                observers.forEach((callback) => callback(currentValue));
            };

            port.start();

            port.postMessage({ action: "SUBSCRIBE" });

            this.next = function (value) {
                port.postMessage({
                    action: "NEXT",
                    value: value
                });
            };

            this.getValue = function () {
                return currentValue;
            };

            this.subscribe = function (callback) {
                observers.add(callback);
                if (hasValue)
                    callback(currentValue);

                return {
                    unsubscribe: function () {
                        observers.delete(callback);
                    }
                };
            };
        } catch (e) {
            console.log('SharedWorker Error: ', e);
        }
    }

    global.store = new BehaviorSubject();
})(window);
