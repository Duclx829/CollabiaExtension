const CDNSHA = sessionStorage.getItem('cdnsha') || '@HEAD';
const CDN_BASE_URL = "https://cdn.jsdelivr.net/gh/Duclx829/CollabiaExtension";

(function (global) {
    function BehaviorSubject() {
        const worker = new SharedWorker(`${CDN_BASE_URL}@${CDNSHA}/data-worker.js`, "DataWorker");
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
    }

    global.store = new BehaviorSubject();
})(window);
