let currentValue = null;

const clients = new Set();

self.onconnect = function (event) {
    const port = event.ports[0];
    clients.add(port);
    port.onmessage = function (event) {
        const { action, value } = event.data;
        switch (action) {
            case "SUBSCRIBE":
            case "GET":
                port.postMessage({
                    type: "VALUE",
                    value: currentValue
                });
                break;

            case "NEXT":
                currentValue = value;
                clients.forEach(client => {
                    client.postMessage({
                        type: "VALUE",
                        value: currentValue
                    });
                });
                break;
        }
    };

    port.start();
};