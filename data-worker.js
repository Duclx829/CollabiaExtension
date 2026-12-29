
let currentValue = null;

const clients = new Map();
self.onconnect = (event) => {
    const port = event.ports[0];

    clients.set(port, true);

    port.onmessage = (event) => {
        const { action, value } = event.data;

        switch (action) {
            case "SUBSCRIBE":
                port.postMessage({ type: "VALUE", value: currentValue });
                break;

            case "NEXT":
                currentValue = value;
                // Broadcast new value to every client
                for (const client of clients.keys()) {
                    client.postMessage({
                        type: "VALUE",
                        value: currentValue
                    });
                }
                break;

            case "GET":
                port.postMessage({
                    type: "VALUE",
                    value: currentValue
                });
                break;
        }
    };

    port.onmessageerror = () => {
        clients.delete(port);
    };

    port.start();
};
