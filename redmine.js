(async () => {
    const CDNSHA = sessionStorage.getItem('cdnsha') || '@HEAD';
    const CDN_BASE_URL = "https://cdn.jsdelivr.net/gh/Duclx829/CollabiaExtension";
    try {
        const store = await import(`${CDN_BASE_URL}@${CDNSHA}/store.js`);
        console.log(store);
    } catch (e) {
        console.log(e);
    }

    // window.addEventListener("localforage", (event) => {
    //     console.log(data);
    // });
})();
