class HttpClient {
    baseUrl = origin;

    constructor(url) {
        if (!url) return;

        if (url.endsWith('/')) url = url.slice(0, -1);
        this.baseUrl = url;
    }

    async get(url, params, options = {}) {
        let queryStr = '';
        if (params)
            queryStr = '?' + Object.entries(params).map(([key, value]) => {
                if (Array.isArray(value))
                    return `${key}=${value.join(`&${key}=`)}`;

                if (typeof value === 'object')
                    return `${key}=${encodeURIComponent(JSON.stringify(value))}`;

                return `${key}=${encodeURIComponent(value)}`;
            }).join('&');

        if (url && !url.startsWith('/'))
            url = `/${url}`;

        try {
            const resp =
                await (
                    await fetch(
                        `${this.baseUrl}${url}${queryStr}`,
                        {
                            method: "GET",
                            headers: {
                                "Content-Type": options?.contentType ?? "application/json",
                            },
                        }
                    )
                ).json();
            return resp;
        } catch (e) {
            console.log('HTTP ERROR [GET]: ', e);
            return null;
        }
    }
}
