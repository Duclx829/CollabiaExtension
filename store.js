class BehaviorSubject {
    constructor() {
        const CDNSHA = sessionStorage.getItem('cdnsha') || '@HEAD';
        const CDN_BASE_URL = "https://cdn.jsdelivr.net/gh/Duclx829/CollabiaExtension";

        this.worker = new SharedWorker(
            new URL(`${CDN_BASE_URL}@${CDNSHA}/data-worker.js`, `${CDN_BASE_URL}@${CDNSHA}/store.js`),
            { type: "module" }
        );

        this.port = this.worker.port;
        this.observers = new Set();
        this.currentValue = undefined;
        this.hasValue = false;

        this.port.onmessage = (event) => {
            const { type, value } = event.data;

            if (type === "VALUE") {
                this.currentValue = value;
                this.hasValue = true;

                this.observers.forEach(observer => {
                    observer(value);
                });
            }
        };

        this.port.start();

        this.port.postMessage({
            action: "SUBSCRIBE"
        });
    }

    next(value) {
        this.port.postMessage({
            action: "NEXT",
            value
        });
    }

    getValue() {
        return this.currentValue;
    }

    subscribe(callback) {
        this.observers.add(callback);

        // Immediately emit latest value to new subscriber
        if (this.hasValue) {
            callback(this.currentValue);
        }

        return {
            unsubscribe: () => {
                this.observers.delete(callback);
            }
        };
    }
}

export const store = new BehaviorSubject();
