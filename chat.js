(() => {
    let extRtID = sessionStorage.getItem('ext_rt_id');
    let mouseStopThrottle = Number(localStorage.getItem('mousestop-throttle'));
    let mouseHoverThrottle = Number(localStorage.getItem('mousehover-throttle'));
    let longPressDuration = Number(localStorage.getItem('longpress-duration'));
    let mouseStopTimeout;
    let mouseHoverTimeout;
    let leftMouseHoldTimeout;
    let middleClickLongpressTimeout;
    let contextmenuOpenedByHold;
    let isMouseout;
    let trackRootInterval;
    const timeout = {};
    const modalInfo = {};
    const pointer = {x: 0, y: 0};
    let contextMenu;
    let lastMiddleClickTime = 0;
    let liquidGlassFilterElement;
    let messageInput;
    let enableLGFrame;
    if (!mouseStopThrottle) localStorage.setItem('mousestop-throttle', mouseStopThrottle = 500);
    if (!mouseHoverThrottle) localStorage.setItem('mousehover-throttle', mouseHoverThrottle = 100);
    if (!longPressDuration) localStorage.setItem('longpress-duration', longPressDuration = 500);

    let cachedMask;
    let sidebarContainer, sidebarScroller;
    try {
        cachedMask = new Set(JSON.parse(sessionStorage.getItem('masked')) || [])
    } catch (e) {
    }

    if (navigation) {
        handleNavigationChange(location.href);

        function onNavigationSuccess() {
            handleNavigationChange(navigation.currentEntry.url);
        }

        navigation.addEventListener('navigatesuccess', onNavigationSuccess);

        function handleNavigationChange(url) {
            if (url.startsWith(`${window.origin}/chat/main-content`)) {
                const urlParams = new URLSearchParams(window.location.search);
                checkMaskMessage(urlParams);
            } else {
                navigation.removeEventListener('navigatesuccess', onNavigationSuccess);
            }
        }

        function checkMaskMessage(urlParams) {
            if (!cachedMask)
                return;

            const channelId = urlParams.get("channelId");
            const userId = urlParams.get("userId");
            if (
                document.body &&
                (
                    channelId ||
                    userId
                )
            ) {
                if (
                    cachedMask.has(channelId) ||
                    cachedMask.has(userId)
                ) {
                    const className = document.body.className?.toString();
                    if (!className || !className.includes('anti-spy'))
                        document.body.classList.add('anti-spy');
                } else {
                    document.body.classList.remove('anti-spy');
                }
            }
        }
    }

    function isImgExist(url) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve(true);
            img.onerror = () => resolve(false);
            img.src = url;
        });
    }

    const getExtRtID = () =>
        getComputedStyle(document.documentElement)
            ?.getPropertyValue('--app-bg-image')
            ?.match(/chrome-extension:\/\/+?.[^/]+/)
            ?.at(0)
            ?.replace('chrome-extension://', '')
            ?? '';

    const onKeydown = (event) => {
    }

    const onScroll = (event) => {
        if (contextMenu) closeContextMenu();
        clearTimeout(leftMouseHoldTimeout);
        clearTimeout(mouseStopTimeout);
        resetMiddleClickLongPress();
    }

    const onMouseMove = (evt) => {
        pointer.x = evt.clientX;
        pointer.y = evt.clientY;
        resetMiddleClickLongPress();
        clearTimeout(leftMouseHoldTimeout);
        clearTimeout(mouseStopTimeout);
        clearTimeout(mouseHoverTimeout);
        mouseStopTimeout = setTimeout(() => onMouseStop(evt), mouseStopThrottle);
        mouseHoverTimeout = setTimeout(() => onMouseHover(evt), mouseHoverThrottle);
    }

    const onMouseHover = (evt) => {
        const className = evt.target.className?.toString() ?? '';
        if (
            className === 'redmine-issue-link' &&
            !evt.target.href &&
            evt.target.getAttribute('data-href')
        ) {
            evt.target.href = evt.target.getAttribute('data-href');
            evt.target.classList.remove('redmine-issue-link')
            evt.target.setAttribute('target', '_blank');
            evt.target.replaceWith(evt.target.cloneNode(true));
        }
    }

    const onMouseStop = (evt) => {
        if (isMouseout)
            return;

        const className = evt.target.className?.toString() ?? '';
        console.log('[MOUSE_STOP]', {event: evt, className});
        if (className === '') {
            const el = evt.target;
            const parent = el.parentNode?.parentNode;
            const classNamePrefix = sessionStorage.getItem('class_prefix');
            if (
                parent &&
                parent.classList?.contains(`${classNamePrefix}DMItemLeft`) &&
                containsJapanese(el.textContent)
            ) showTranslation(window.getSelection().toString() || el.textContent, parent);
        } else if (
            className.includes('replied-text') &&
            !evt.target.querySelector('.cqThemeDeleteMessage')
        ) showTooltip(`reply-preview_${new Date().getTime().toString(16)}`, evt.target, pointer);
        else if (
            className === 'chat-image-resource-contain'
            // className === 'chat-image-resource-cover'
        ) imgPreviewEvent(evt.target);
        else if (
            className.includes('item-last-message') ||
            className.includes('last-message-author') ||
            className.includes('last-message-separator') ||
            className.includes('last-message-content')
        ) sideBarItemPreview(evt.target.closest('.item-last-message') ?? evt.target);
        else if (className === 'item-comment-image-chat') previewCommentImage(evt.target);
        else if (className.startsWith('img-mention-input-in-write-message')) {
            const node = document.createElement('img');
            const name = evt.target.nextSibling.textContent ?? '';
            if (!extRtID) {
                extRtID = getExtRtID();
                sessionStorage.setItem('ext_rt_id', extRtID);
            }
            node.src = `chrome-extension://${extRtID}/image/qr/${name}.png`;
            imgPreviewEvent(node);
        } else if (
            className === 'pointer' &&
            evt?.target?.nextSibling?.className?.toString().startsWith('message-time')
        ) {
            const node = document.createElement('img');
            const name = evt.target.textContent;
            if (!extRtID) {
                extRtID = getExtRtID();
                sessionStorage.setItem('ext_rt_id', extRtID);
            }
            node.src = `chrome-extension://${extRtID}/image/qr/${name}.png`;
            imgPreviewEvent(node);
        }
    }

    const onContextMenu = (event) => {
        const target = event.target;
        clearTimeout(leftMouseHoldTimeout);
        clearTimeout(mouseStopTimeout);
        resetMiddleClickLongPress();
        console.log('[MOUSE_EVENT]: ContextMenu', event);

        const className = target.className?.toString() ?? '';
        if (className.startsWith('cqThemeDMItemLeft') && className.includes('DMItemLeft_contentMessageMaxWidth__')) {
            event.preventDefault();
            showContextMenu({x: event.clientX, y: event.clientY}, msgContentCopyOptions(target.childNodes?.item(0)?.childNodes?.item(0)));
        } else if (
            target.parentNode?.className?.toString().startsWith('cqThemeDMItemLeft') &&
            target.parentNode?.className?.toString().includes('DMItemLeft_contentMessageMaxWidth__')
        ) {
            event.preventDefault();
            showContextMenu({x: event.clientX, y: event.clientY}, msgContentCopyOptions(target.childNodes?.item(0)));
        } else if (
            target.parentNode?.parentNode?.className?.toString().startsWith('cqThemeDMItemLeft') &&
            target.parentNode?.parentNode?.className?.toString().includes('DMItemLeft_contentMessageMaxWidth__')
        ) {
            event.preventDefault();
            showContextMenu({x: event.clientX, y: event.clientY}, msgContentCopyOptions(target));
        } else if (
            target.parentNode?.parentNode?.parentNode?.parentNode?.className?.toString().startsWith('cqThemeDMItemLeft') &&
            target.parentNode?.parentNode?.parentNode?.parentNode?.className?.toString().includes('DMItemLeft_contentMessageMaxWidth__')
        ) {
            event.preventDefault();
            showContextMenu({x: event.clientX, y: event.clientY}, msgContentCopyOptions(target.parentNode.parentNode));
        } else if (className === 'code-block') {
            event.preventDefault();
            showContextMenu({x: event.clientX, y: event.clientY}, codeCopyOptions(target.childNodes?.item(0)));
        } else if (target.tagName === 'CODE') {
            event.preventDefault();
            showContextMenu({x: event.clientX, y: event.clientY}, codeCopyOptions(target));
        } else if (
            target.tagName === 'A' &&
            (
                className === 'redmine-issue-link' ||
                // target.href === target.innerText
                target.href
            )
        ) {
            showContextMenu({x: event.clientX, y: event.clientY}, linkContextOptions(target.href || target.getAttribute('data-href')));
            event.preventDefault();
        }
    }

    const onClick = async (event) => {
        const target = event.target;
        const className = target.className?.toString() ?? '';
        const rect = target.getBoundingClientRect();
        // LeftMessageItemNoFile
        if (className.startsWith('cqThemeDMItemLeft')) {
            if (event.clientX > rect.right && event.clientX < rect.right + 144) scrollToHoverActionTags(target.childNodes.item(2), event);
            return;
        }

        // RightMessageItemNoFile
        if (className.startsWith('DMItemRight_contentMessages__')) {
            if (event.clientX > rect.left - 144 && event.clientX < rect.left) scrollToHoverActionTags(target.childNodes.item(2), event);
            return;
        }

        // MessageItemContainFile
        if (target.childNodes.item(0)?.className?.toString().startsWith('dm-grid-container')) {
            if(target.previousSibling?.className?.toString().startsWith('cqThemeDMItemLeft')) {
                // LeftMessageItemContainFile
                if (event.clientX > rect.right && event.clientX < rect.right + 144)
                    scrollToHoverActionTags(target.parentNode?.childNodes.item(3), event);
            } else if (target.parentNode.parentNode.className?.toString().startsWith('DMItemLeft_messagesContainer__')) {
                // LeftMessageItemOnlyFile
                if (event.clientX > rect.right && event.clientX < rect.right + 144)
                    scrollToHoverActionTags(target.parentNode?.childNodes.item(2), event);
            } else {
                // RightMessageItemContainFile
                if (event.clientX > rect.left - 144 && event.clientX < rect.left)
                    scrollToHoverActionTags(
                        target.previousSibling?.childNodes.item(1)
                        ?? target.parentNode?.childNodes.item(2)
                        ,
                        event
                    );
            }

            return;
        }

        if (
            // !leftMouseHoldTimeout &&
            contextMenu &&
            (
                !contextMenu.isSameNode(target) ||
                !contextMenu?.contains(target)
            )
        ) closeContextMenu();

        // if (className === 'redmine-issue-link'
        // ) {
        //     const openNewTab = target.parentNode?.parentNode?.querySelector('.redmine-popover > .redmine-popover-btn:nth-child(2)');
        //     if (openNewTab)
        //         openNewTab.click();
        // }
        // if (
        //     className === 'dm-grid-item border' &&
        //     target.childNodes?.item(0)?.childNodes?.item(0).tagName === 'IMG'
        // ) await copyImage(target.querySelector('img'));
    }

    const onMouseDown = (event) => {
        console.log('[MOUSE_EVENT]: MouseDown', event);
        // if  (event.button === 0) {
        //     if (event.shiftKey) return;
        //
        //     resetMiddleClickLongPress();
        //     clearTimeout(leftMouseHoldTimeout);
        //     leftMouseHoldTimeout = setTimeout(() => onLeftMouseHold(event.target, event), 350);
        //     return;
        // }
        if (event.button === 0) {
            clearTimeout(leftMouseHoldTimeout);
            leftMouseHoldTimeout = setTimeout(() => onLeftMouseHold(event), longPressDuration);
            return;
        }

        if (event.button === 1) {
            event.preventDefault();
            return onMiddleClick(event.target, event);
        }
    }

    const onMouseUp = (event) => {
        if (event.button === 0) {
            clearTimeout(leftMouseHoldTimeout);
            // if (
            //     !contextmenuOpenedByHold &&
            //     contextMenu &&
            //     (
            //         !contextMenu.isSameNode(event.target) ||
            //         !contextMenu?.contains(event.target)
            //     )
            // ) closeContextMenu();

            // setTimeout(() => {
            // clearTimeout(leftMouseHoldTimeout);
            // leftMouseHoldTimeout = null;
            // contextmenuOpenedByHold = false;
            // }, 0);
            return;
        }

        if (event?.button === 1) {
            if (middleClickLongpressTimeout) {
                resetMiddleClickLongPress();
                if (Date.now() - lastMiddleClickTime < longPressDuration) {
                    if (isValidImgElement(event.target)) copyImage(event.target);
                }
            }

            lastMiddleClickTime = 0;
        }
    }

    const onMiddleClick = (target, event) => {
        lastMiddleClickTime = Date.now();

        if (!target) return;

        const className = target.className?.toString() ?? '';
        clearTimeout(leftMouseHoldTimeout);
        clearTimeout(mouseStopTimeout);
        const sidebarItem = target.closest('.dm-side-bar-item');
        if (!!sidebarItem) {
            const id = sidebarItem.parentNode.getAttribute('data-channel-id') || sidebarItem.parentNode.getAttribute('data-user-id');
            if (cachedMask.has(id)) {
                sidebarItem.removeAttribute('data-mask');
                cachedMask.delete(id);
            } else {
                sidebarItem.setAttribute('data-mask', 'true');
                cachedMask.add(id);
            }

            checkMaskMessage(new URLSearchParams(window.location.search));
            setSessionStorage('masked', Array.from(cachedMask.values()));
            return;
        }

        // if (className === 'redmine-issue-link' && !target.href) {
        //     const href = target.getAttribute('data-href');
        //     if (href) window.open(href, '_blank');
        //     return;
        // }

        if(isValidImgElement(target))
            middleClickLongpressTimeout = setTimeout(() => downloadImage(target?.src), longPressDuration);
    }

    function onLeftMouseHold(event) {
        // contextmenuOpenedByHold = true;
        // onContextMenu(target, event);
        const className = event.target.className?.toString() ?? '';
        if (className === '') {
            const el = event.target;
            const parent = el.parentNode?.parentNode;
            const classNamePrefix = sessionStorage.getItem('class_prefix');
            if (
                parent &&
                parent.classList?.contains(`${classNamePrefix}DMItemLeft`) &&
                el.textContent
            ) showTranslation(window.getSelection().toString() || el.textContent, parent, false);
        }
    }

    function onSidebarContextMenu(event) {
        requestAnimationFrame(() => {
            const sideBarItem = event.target.closest('[data-channel-id][data-channel-name]');
            if (!sideBarItem || !sidebarScroller)
                return;

            const rect = sidebarScroller.getBoundingClientRect();
            const clientX = event.clientX - rect.left;
            const clientY = event.clientY - rect.top + sidebarScroller.scrollTop;
            sidebarContainer.style.setProperty('--ctxmenu-p-left', `${Math.max(clientX, 180)}px`);
            sidebarContainer.style.setProperty('--ctxmenu-p-top', `${clientY}px`);
            sidebarContainer.style.setProperty('--ctxmenu-transform-y', `${clientY + 180 >= window.screen.availHeight ? -100 : 0}%`);
        })
    }

    function resetMiddleClickLongPress() {
        clearTimeout(middleClickLongpressTimeout);
        middleClickLongpressTimeout = null;
    }

    async function showTranslation(text, target, multipleTranslations = true) {
        const [
            en,
           vi
        ] = await Promise.all([
            multipleTranslations ? translateText(text, 'en') : null,
            translateText(text, 'vi'),
        ]);
        const div = document.createElement('div');
        multipleTranslations
            ? div.innerHTML = `<span style="color: var(--color-message-focused-border)">En:</span> <span>${en.translation}</span><br/><hr style="width: 80%; margin: 1rem auto"/><span style="color: var(--color-message-focused-border)">Vi:</span> <span>${vi.translation}</span>`
            : div.innerHTML = `<span style="color: var(--color-message-focused-border)">Vi:</span> <span>${vi.translation}</span>`;

        showTooltip(
            `translate_${new Date().getTime().toString(16)}`,
            div,
            pointer,
        )
    }

    let ggTranslateHttp;
    if (typeof HttpClient !== 'undefined')
        ggTranslateHttp = new HttpClient(`https://translate-pa.googleapis.com/v1`);

    async function translateText(text, targetLanguage) {
        try {
            if (!ggTranslateHttp) {
                if (typeof HttpClient === 'undefined')
                    return;

                ggTranslateHttp = new HttpClient(`https://translate-pa.googleapis.com/v1`);
            }

            const resp = await ggTranslateHttp.get(
                '/translate',
                {
                    "params.client": "gtx",
                    "query.source_language": "auto",
                    "query.target_language": targetLanguage,
                    "query.display_language": targetLanguage,
                    "query.text": text,
                    "key": "AIzaSyDLEeFI5OtFBwYBIoK_jj5m32rZK5CkCXA",
                    "data_types": ["TRANSLATION", "SENTENCE_SPLITS", "BILINGUAL_DICTIONARY_FULL", "ROMANIZATION_SOURCE", "ROMANIZATION_TARGET"],
                }
            );
            return ({
                lang: targetLanguage,
                source: text,
                translation: resp.translation,
            });
        } catch (e) {
            console.log('Failed', e);
            return null;
        }
    }

    function showContextMenu(position, children) {
        if (!children) return;

        if (!contextMenu) {
            contextMenu = document.createElement('div');
            contextMenu.id = 'context-menu';
            const div = document.createElement('div');
            Object.assign(div.style, {
                height: 'fit-content',
                width: 'fit-content',
                maxHeight: '100px',
                border: '1px solid rgb(212 212 212)',
                background: '#fff',
                borderRadius: '.5rem',
                overflow: 'auto',
                boxShadow: 'rgba(0, 0, 0, 30%) 1px 2px 3.5px',
                marginBottom: '5px',
                transformOrigin: 'bottom left',
                animation: 'contextMenuOpen 200ms ease-in-out forwards',
            });
            Object.assign(contextMenu.style, {
                position: 'fixed',
                left: `${position.x}px`,
                top: `${position.y}px`,
                height: 'fit-content',
                width: 'fit-content',
                zIndex: 99,
                opacity: 0,
                transform: 'translate(-1rem, calc(-100% + 1rem))',
                animation: 'fadeIn 100ms ease-in-out forwards',
            });
            div.appendChild(children);
            contextMenu.appendChild(div);
        } else {
            contextMenu.childNodes.item(0).innerHTML = '';
            contextMenu.childNodes.item(0).appendChild(children);
            contextMenu.childNodes.item(0).style.animation = 'none';
            Object.assign(contextMenu.style, {
                left: `${position.x}px`,
                top: `${position.y}px`,
                animation: 'none',
                opacity: 1,
            });
        }

        document.body.append(contextMenu);
        const rect = contextMenu.getBoundingClientRect();
        const offsetTop = position.y - rect.height + 32;
        const offsetRight = window.innerWidth - (position.x + rect.width) + 16;
        if (offsetTop < 0 || offsetRight < 0) {
            const translateX = offsetRight < 0 ? 'calc(-100% + 1rem)' : '-1rem';
            const translateY = offsetTop < 0 ? '-1rem' : 'calc(-100% + 1rem)';
            contextMenu.style.transform = `translate(${translateX}, ${translateY})`;
            contextMenu.childNodes.item(0).style.transformOrigin = `${offsetTop < 0 ? 'top' : 'bottom'} ${offsetRight < 0 ? 'right' : 'left'}`;
        } else {
            contextMenu.style.transform = 'translate(-1rem, calc(-100% + 1rem))';
            contextMenu.childNodes.item(0).style.transformOrigin = 'bottom left';
        }
    }

    function openModal(id, children, backdropBgUrl) {
        try {
            let site = document.body.querySelector('.site');
            const div = document.createElement('div');
            div.id = id;
            div.className = 'image-quickview';
            div.append(children);
            site.prepend(div);
            modalInfo[id] = { lastX: pointer.x, lastY: pointer.y };
            div.addEventListener('mousemove', () => {
                if (
                    modalInfo[id] == null ||
                    Math.abs(pointer.x - modalInfo[id].lastX) > 16 ||
                    Math.abs(pointer.y - modalInfo[id].lastY) > 16
                ) {
                    div.remove();
                    if (modalInfo[id]) delete modalInfo[id]
                }
            });
        } catch (e) {
            console.log(e);
        }
    }

    function containsJapanese(str) {
        return /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uFF66-\uFF9F]/.test(str);
    }

    function imgPreviewEvent(node) {
        const id = btoa(node.getAttribute('src') ?? '');
        if (modalInfo[id] != null) return;
        const div = document.createElement('div');
        div.append(node.cloneNode(true));
        openModal(id, div);
    }

    function previewCommentImage(node) {
        const parentNode = node.parentNode;
        const div = document.createElement('div');
        div.id = 'comment-image-preview';
        const footer = document.querySelector('.cqThemeDMFooter.chat-input-messages');
        const ratio = node.naturalWidth / node.naturalHeight;
        let naturalWidth = node.naturalWidth;
        let naturalHeight = node.naturalHeight;

        if (ratio > 1) {
            if (naturalWidth > 500) {
                naturalHeight = Math.min(500 / ratio, 300);
                naturalWidth = Math.min(naturalHeight * ratio, 500);
            }
        } else if (ratio < 1) {
            if (naturalHeight > 300) {
                naturalWidth = Math.min(300 * ratio, 500);
                naturalHeight = Math.min(naturalWidth / ratio, 300);
            }
        } else {
            if (naturalHeight > 300) naturalWidth = naturalHeight = 300;
        }

        const rect = node.getBoundingClientRect();
        const centerX = rect.left + (rect.width / 2);
        let left = centerX - (naturalWidth / 2);
        let bottom = window.innerHeight - (rect.top) + 4;
        if (left < footer.getBoundingClientRect().left)
            left = footer.getBoundingClientRect().left;
        else if (left + naturalWidth > window.innerWidth)
            left = window.innerWidth - naturalWidth - 4;

        Object.assign(div.style, {
            height: `${naturalHeight}px`,
            width: `${naturalWidth}px`,
            aspectRatio: ratio,
            maxWidth: 'min(500px, 80svw)',
            maxHeight: 'min(300px, 80svh)',
            border: '1px solid rgb(212 212 212)',
            background: '#fff',
            position: 'fixed',
            left: `${left}px`,
            bottom: `${bottom}px`,
            borderRadius: '1rem',
            overflow: 'hidden',
            boxShadow: 'rgba(0, 0, 0, 30%) 1px 2px 3.5px',
            zIndex: 99,
            opacity: 0,
            animation: 'fadeIn 150ms ease-in-out forwards',
        });
        div.appendChild(node.cloneNode(true));
        parentNode.append(div);
        node.addEventListener('mouseout', () => div.remove());
    }

    function sideBarItemPreview(node) {
        showTooltip(`sidebar-item-preview_${new Date().getTime().toString(16)}`, node, pointer);
    }

    function closeContextMenu() {
        if (!contextMenu) return;

        contextMenu.remove();
        contextMenu = null;
    }

    function scrollToHoverActionTags(target, event) {
        if (!target) return;

        const container = target.closest('#container-listMessage');
        const containerRect = container.getBoundingClientRect();
        const itemRect = target.getBoundingClientRect();

        const clickY = event.clientY - containerRect.top;
        const offset =
            itemRect.top -
            containerRect.top -
            clickY +
            (itemRect.height / 2)
        ;

        smoothScroll(container, container.scrollTop + offset, 200);
    }

    function trackDomChanges() {
        let root;
        trackRootInterval = setInterval(() => {
            root = document.body.querySelector('#root');
            if (root) {
                let addedNode, removedNode, className, msgItemId = {}, chatHeader = null;
                const observer = new MutationObserver((entries) => {
                    for (let entry of entries)  {
                        removedNode = entry?.removedNodes.item(0);
                        addedNode = entry?.addedNodes.item(0);
                        className = addedNode?.className?.toString() ?? removedNode?.className?.toString();

                        if(
                            !className?.startsWith('message-item') &&
                            className !== 'chat-image-resource-cover'
                        ) continue;

                        if (addedNode?.childNodes.length) {
                            let id, msgResourceItemEle, dmGridItem;
                            if (className === 'chat-image-resource-cover') {
                                if (addedNode.src) {
                                    msgResourceItemEle =  addedNode.parentNode?.parentNode?.parentNode;
                                    dmGridItem = addedNode.parentNode?.parentNode;
                                    id = addedNode.parentNode?.parentNode?.parentNode?.parentNode?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.id;
                                } else {
                                    msgResourceItemEle =  addedNode.parentNode?.parentNode?.parentNode;
                                    dmGridItem = addedNode.parentNode?.parentNode;
                                    id = addedNode.parentNode?.parentNode?.parentNode?.parentNode?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.parentNode
                                        ?.id;
                                }
                            } else {
                                id = addedNode.id;
                                dmGridItem = addedNode?.parentNode;
                                msgResourceItemEle = addedNode.querySelector('[class^="DMResources_listVideoOrImageMoreThan2Item__"]')
                                    ?? addedNode.querySelector('[class^="DMResources_listVideoOrImage2Item__"]');
                            }

                            if (dmGridItem?.id) continue;

                            msgItemId[id] = { totalImages: 0 };
                            if (msgResourceItemEle) {
                                for(let item of msgResourceItemEle.childNodes) {
                                    if (
                                        item.childNodes.item(0)?.className?.toString().startsWith('chat-image-resource-cover') ||
                                        item.childNodes.item(0)?.childNodes?.item(0)?.className?.toString().startsWith('chat-image-resource-cover')
                                    ) {
                                        msgItemId[id].totalImages += 1;
                                        if (msgItemId[id].totalImages > 4) {
                                            item.classList.add('dm-grid-item-image', `dm-grid-item-image-${msgItemId[id].totalImages}`, 'hidden');
                                            item.id = `${id}__${msgItemId[id].totalImages}`
                                        } else {
                                            item.classList.add('dm-grid-item-image', `dm-grid-item-image-${msgItemId[id].totalImages}`);
                                            item.id = `${id}__${msgItemId[id].totalImages}`
                                        }
                                    }
                                }

                                msgResourceItemEle.setAttribute('data-image-count', msgItemId[id].totalImages);
                                if (msgItemId[id].totalImages >= 4)
                                    msgResourceItemEle.classList.add('msg-item-image-stack', `total-${msgItemId[id].totalImages}-images`, 'more-than-4-images');
                                else if (msgItemId[id].totalImages > 1) msgResourceItemEle.classList.add('msg-item-image-stack', `total-${msgItemId[id].totalImages}-images`);
                            }
                        }
                    }
                });
                observer.observe(root, { childList: true, subtree: true });
                clearInterval(trackRootInterval);
            }
        }, 500);
    }

    let messageContainer, showSTOButton = false, urlChangeCount = 0;
    const handleMsgContainerScroll = (e) => {
        // requestAnimationFrame(() => {
        //     const scrollHeight = e.target.scrollHeight;
        //     if (scrollHeight >= -200 && !showSTOButton) {
        //         const toBottomBtn = e.target?.children?.item(0)?.children?.item(1);
        //         if (toBottomBtn && toBottomBtn.classList?.value === 'position-absolute shadow') {
        //             showSTOButton = true;
        //             toBottomBtn.setAttribute('data-stb-status', 'active');
        //         }
        //     } else {
        //         showSTOButton = false;
        //     }
        // })
    }

    const SVG_NS = "http://www.w3.org/2000/svg";

    const createSvgElement = (tag, attributes = {}) => {
        const element = document.createElementNS(SVG_NS, tag);

        Object.entries(attributes).forEach(([key, value]) => {
            element.setAttribute(key, value);
        });

        return element;
    };

    const createLQFElement = () => {
        if (liquidGlassFilterElement) return;

        liquidGlassFilterElement = createSvgElement("svg", {
            xmlns: SVG_NS,
            style: "position: absolute; width: 0; height: 0; pointerEvents: none",
        });
        const filter = createSvgElement("filter", {
            id: "liquid-glass",
            filterUnits: "userSpaceOnUse",
            primitiveUnits: "userSpaceOnUse",
        });
        const border = createSvgElement("feImage", {
            id: "glass-border",
            result: "border-tex",
        });
        const displacementBlur = createSvgElement("feGaussianBlur", {
            id: "displacement-blur",
            in: "border-tex",
            stdDeviation: "20",
            result: "blurred-map",
        });
        // const transfer = createSvgElement("feComponentTransfer", {
        //     in: "blurred-map",
        //     result: "dispMap",
        // });
        // const alpha = createSvgElement("feFuncA", {
        //     type: "discrete",
        //     tableValues: "0 1 1 1 1 1 1 1 1",
        // });
        // const displacementMap = createSvgElement("feDisplacementMap", {
        //     id: "displacement-map",
        //     in: "SourceGraphic",
        //     in2: "blurred-map",
        //     scale: "40",
        //     xChannelSelector: "R",
        //     yChannelSelector: "G",
        // });
        // transfer.appendChild(alpha);
        // const displacementMap = createSvgElement("feDisplacementMap", {
        //     id: "displacement-map",
        //     in: "SourceGraphic",
        //     in2: "dispMap",
        //     scale: "40",
        //     xChannelSelector: "R",
        //     yChannelSelector: "G",
        // });
        const blur = createSvgElement("feGaussianBlur", { stdDeviation: "0.5" });

        filter.appendChild(border);
        filter.appendChild(displacementBlur);
        // filter.appendChild(transfer);
        const backdropBlur = createSvgElement("feGaussianBlur", {
            id: "backdrop-blur",
            in: "SourceGraphic",
            stdDeviation: "2",
            result: "backdrop-blurred"
        });
        filter.appendChild(backdropBlur);
        const displacementMap = createSvgElement("feDisplacementMap", {
            id: "displacement-map",
            in: "backdrop-blurred",
            in2: "blurred-map",
            scale: "40",
            xChannelSelector: "R",
            yChannelSelector: "G",
        });
        filter.appendChild(displacementMap);
        filter.appendChild(blur);
        liquidGlassFilterElement.appendChild(filter);
        document.body.append(liquidGlassFilterElement);
    }

    const cleanup = () => {
        clearTimeout(mouseStopTimeout);
        clearTimeout(mouseHoverTimeout);
        clearTimeout(leftMouseHoldTimeout);
        clearTimeout(middleClickLongpressTimeout);
        // clearInterval(trackRootInterval);

        document.body.removeEventListener('click', onClick);
        document.body.removeEventListener('contextmenu', onContextMenu);
        document.body.removeEventListener('mousemove', onMouseMove);
        document.body.removeEventListener('mousedown', onMouseDown);
        document.body.removeEventListener('mouseup', onMouseUp);
        document.body.removeEventListener('wheel', onScroll);
        document.body.removeEventListener('keydown', onKeydown, true);
        if (sidebarContainer) sidebarContainer.removeEventListener('contextmenu', onSidebarContextMenu);
        if (messageContainer) messageContainer.removeEventListener('scroll', handleMsgContainerScroll);
        if (liquidGlassFilterElement) liquidGlassFilterElement.remove();
    }

    if (document.body) {
        document.body.addEventListener('click', onClick);
        document.body.addEventListener('contextmenu', onContextMenu, { capture: true });
        document.body.addEventListener('mousemove', onMouseMove);
        document.body.addEventListener('mousedown', onMouseDown);
        document.body.addEventListener('mouseup', onMouseUp);
        document.body.addEventListener('wheel', onScroll);
        document.body.addEventListener('keydown', onKeydown, true);

        createLQFElement();

        const chatFrameBgImgUrl =
            getComputedStyle(document.documentElement)
                .getPropertyValue('--app-chat-frame-bg-image')
                .trim()
                .replace(/^url\(["']?|["']?\)$/g, '');

        isImgExist(chatFrameBgImgUrl)
            .then((exist) => {
                if (!exist) return;

                const wrapper = document.querySelector('body > #root:not(:has(.has-bg))');
                if (!wrapper) return;

                wrapper.classList.add('has-bg');
            })
            .catch(() => {});

        window.addEventListener("list_channel_response", () => {
            console.log('list channel response');
            if (sidebarContainer) return;

            requestAnimationFrame(() => requestAnimationFrame(() => {
                if (
                    urlChangeCount === 0 &&
                    dmBody === undefined
                ) onUrlChanges();

                if (sidebarContainer) return;

                sidebarContainer = document.querySelector('#side-bar-message .container-side-bar-search');
                if (sidebarContainer) {
                    sidebarScroller = sidebarContainer.children.item(0).children.item(0);
                    sidebarContainer.addEventListener('contextmenu', onSidebarContextMenu);
                }
            }));
        });

        messageContainer = document.querySelector('#container-listMessage')
        if (messageContainer) messageContainer.addEventListener('scroll', handleMsgContainerScroll);

        const chatPathName = new URL(location.href).pathname;
        let dmBodySelectorTimeout, dmBody;
        const onDMBodyMouseLeave = (e) => {
            clearTimeout(mouseStopTimeout);
        }

        const removeBodyDMEvent = () => {
            if (!dmBody) return;

            dmBody.removeEventListener('mouseleave', onDMBodyMouseLeave);
        }

        const applyDMBodyEvent = () => {
            clearTimeout(dmBodySelectorTimeout);
            removeBodyDMEvent();
            dmBody = null;
            dmBodySelectorTimeout = setTimeout(() => {
                dmBody = document.querySelector('#container-write-message .body-drm');
                if (dmBody)
                    dmBody.addEventListener('mouseleave', onDMBodyMouseLeave);
            }, 200);
        }

        const enableLiquidGlass = () => {
            if (messageInput && messageInput.id === 'dm-input')
                return;

            messageInput = document.querySelector('#container-write-message .form-input');
            if(!messageInput) return;

            messageInput.id = 'dm-input';
            const glass = messageInput;
            const filter = document.getElementById("liquid-glass");
            const borderImage = document.getElementById("glass-border");
            const displacementBlur = document.getElementById("displacement-blur");
            const displacementMap = document.getElementById("displacement-map");
            if (!glass || !filter || !borderImage || !displacementBlur || !displacementMap) {
                console.log(
                    "[ERROR]: Liquid Glass: Missing elements.",
                    !glass ? "#glass" :
                        !filter ? "#filter" :
                            !borderImage ? "#borderImage" :
                                !displacementBlur ? "#displacementBlur" :
                                    !displacementMap ? "#displacementMap" :
                                        ""
                );
                if (messageInput) messageInput.classList.add('frosted');
                return;
            }

            // const CONFIG = {
            //     blur: 24,
            //     displacement: 28,
            //     // displacementBlur: 35,
            //     displacementBlur: 6,
            //     finalBlur: 0.3,
            //     filterPadding: 3,
            //     textureScale: 2,
            //     displacementScale: 40,
            //
            //     refractionBand: 35,
            //     refractionStrength: 0.35,
            // };
            const CONFIG = {
                // blur: 2,
                // displacement: 45,
                // displacementBlur: 40,
                // // displacementBlur: 10,
                // finalBlur: 0.15,
                // filterPadding: 3,
                // textureScale: 2,
                // displacementScale: 65,
                //
                // refractionBand: 35,
                // refractionStrength: 0.35,
                blur: 2,
                displacement: 45,
                displacementBlur: 1, // Was 40
                finalBlur: 0.15,
                filterPadding: 3,
                textureScale: 2,
                displacementScale: 65,

                refractionBand: 35,
                refractionStrength: 0.35,
            };

            let previousWidth = 0;
            let previousHeight = 0;
            let resizeFrame = null;

            function createSVGData(svg) {
                return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
            }

            function setAttributes(element, attributes) {
                for (const [key, value] of Object.entries(attributes))
                    element.setAttribute(key, value);
            }
            function showDisplacementChannels(texture) {
                const img = new Image();

                img.onload = () => {
                    const canvas = document.createElement("canvas");
                    canvas.width = img.width;
                    canvas.height = img.height;

                    const ctx = canvas.getContext("2d");
                    ctx.drawImage(img, 0, 0);

                    const original = ctx.getImageData(
                        0, 0, canvas.width, canvas.height
                    );

                    const createChannel = (channel) => {
                        const output = ctx.createImageData(
                            canvas.width,
                            canvas.height
                        );

                        for (let i = 0; i < original.data.length; i += 4) {
                            const value = original.data[i + channel];

                            output.data[i] = value;
                            output.data[i + 1] = value;
                            output.data[i + 2] = value;
                            output.data[i + 3] = 255;
                        }

                        return output;
                    };

                    [0, 1].forEach((channel, index) => {
                        const preview = document.createElement("canvas");
                        preview.width = canvas.width;
                        preview.height = canvas.height;

                        preview.getContext("2d").putImageData(
                            createChannel(channel), 0, 0
                        );

                        preview.style.cssText = `
                position: fixed;
                top: ${20 + index * 180}px;
                left: 20px;
                width: 500px;
                height: auto;
                z-index: 999999;
                border: 2px solid ${index ? "green" : "red"};
                background: white;
            `;

                        document.body.appendChild(preview);
                    });
                };

                img.src = texture;
            }
            function createDisplacementMap(width, height, padding, radius, band, strength) {
                const canvas = document.createElement("canvas");
                canvas.width = Math.ceil(width + padding * 2);
                canvas.height = Math.ceil(height + padding * 2);
                const ctx = canvas.getContext("2d");
                const imageData = ctx.createImageData(canvas.width, canvas.height);
                const data = imageData.data;
                const cx = width / 2;
                const cy = height / 2;
                const halfWidth = width / 2;
                const halfHeight = height / 2;

                const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

                const smoothstep = (value) => {
                    const t = clamp(value, 0, 1);
                    return t * t * (3 - 2 * t);
                };

                for (let py = 0; py < canvas.height; py++) {
                    for (let px = 0; px < canvas.width; px++) {
                        const x = px - padding;
                        const y = py - padding;
                        const qx = Math.abs(x - cx) - (halfWidth - radius);
                        const qy = Math.abs(y - cy) - (halfHeight - radius);
                        // Rounded rectangle signed distance
                        const outsideX = Math.max(qx, 0);
                        const outsideY = Math.max(qy, 0);
                        const distance =
                            Math.hypot(outsideX, outsideY) +
                            Math.min(Math.max(qx, qy), 0) -
                            radius;
                        let nx = 0;
                        let ny = 0;

                        // Calculate outward normal
                        if (qx > 0 && qy > 0) {
                            const length = Math.hypot(qx, qy) || 1;
                            nx = Math.sign(x - cx) * qx / length;
                            ny = Math.sign(y - cy) * qy / length;
                        } else if (qx > qy) {
                            nx = Math.sign(x - cx);
                        } else {
                            ny = Math.sign(y - cy);
                        }

                        // Refraction fades from the edge toward the center
                        const insideDistance = Math.max(0, -distance);
                        const intensity = distance <= 0 ? 1 - smoothstep(insideDistance / band) : 0;
                        const displacementX = nx * intensity * strength;
                        const displacementY = ny * intensity * strength;
                        const index = (py * canvas.width + px) * 4;
                        // 128 = neutral displacement
                        data[index] = Math.round(128 + displacementX * 255);
                        // data[index + 1] = Math.round(128 + displacementY * 255);
                        // data[index + 2] = 128;
                        data[index] = clamp(
                            Math.round(128 + displacementX * 255),
                            0,
                            255
                        );

                        data[index + 1] = clamp(
                            Math.round(128 + displacementY * 255),
                            0,
                            255
                        );
                        data[index + 3] = 255;
                    }
                }

                ctx.putImageData(imageData, 0, 0);
                return canvas.toDataURL("image/png");
            }

            function updateFilter(width, height) {
                if (!width || !height) return;

                if (
                    width === previousWidth &&
                    height === previousHeight
                ) return;

                previousWidth = width;
                previousHeight = height;
                const { blur, displacement, displacementBlur: dBlur, displacementScale, finalBlur } = CONFIG;
                const padding = Math.ceil(blur * CONFIG.filterPadding + displacement + finalBlur * 3);
                const radius = Math.min(
                    parseFloat(getComputedStyle(glass).borderTopLeftRadius) || 24,
                    width / 2,
                    height / 2
                );
                const texture = createDisplacementMap(
                    width,
                    height,
                    padding,
                    radius,
                    CONFIG.refractionBand,
                    CONFIG.refractionStrength
                );
                showDisplacementChannels(texture);

                // Filter region
                setAttributes(filter, {
                    x: -padding,
                    y: -padding,
                    width: width + padding * 2,
                    height: height + padding * 2,
                    filterUnits: "userSpaceOnUse",
                    primitiveUnits: "userSpaceOnUse"
                });

                // Update blur and displacement
                displacementBlur.setAttribute("stdDeviation", dBlur);
                displacementMap.setAttribute("scale", displacementScale);

                // Generate texture only when dimensions change.
                // const texture = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
                //     <rect width="50%" height="50%" fill="black"/>
                //     <rect x="50%" y="50%" width="50%" height="50%" fill="yellow"/>
                //     <rect y="50%" width="50%" height="50%" fill="green"/>
                //     <rect x="50%" width="50%" height="50%" fill="red"/>
                // </svg>`;

                // const scale = CONFIG.textureScale;
                // setAttributes(borderImage, {
                //     href: createSVGData(texture),
                //     x: -width * (scale - 1) / 2,
                //     y: -height * (scale - 1) / 2,
                //     width: width * scale,
                //     height: height * scale,
                //     preserveAspectRatio: "none"
                // });
                setAttributes(borderImage, {
                    href: createSVGData(texture),
                    x: -padding,
                    y: -padding,
                    width: width + padding * 2,
                    height: height + padding * 2,
                    preserveAspectRatio: "none"
                });
            }

            const resizeObserver = new ResizeObserver(entries => {
                const entry = entries[0];

                if (!entry) return;

                cancelAnimationFrame(resizeFrame);

                resizeFrame = requestAnimationFrame(() => {
                    const rect = glass.getBoundingClientRect();

                    updateFilter(
                        rect.width,
                        rect.height
                    );
                });
            });
            resizeObserver.observe(glass);

            const rect = glass.getBoundingClientRect();
            updateFilter(rect.width, rect.height);
            window.addEventListener("pagehide", () => {
                resizeObserver.disconnect();
                cancelAnimationFrame(resizeFrame);
            }, { once: true });
        }

        const onUrlChanges = () => {
            ++urlChangeCount;
            const url = new URL(location.href);
            let timeout, btnToggleChannelInfo;
            cancelAnimationFrame(enableLGFrame);
            enableLGFrame = requestAnimationFrame(() => enableLiquidGlass());
            const enableChannelInfoAnimation = () => {
                const dmContainer = document.querySelector('#content-write-message > .direct-message-main');
                if (dmContainer) {
                    Object.assign(dmContainer.style, {animation: 'channel-info-close 200ms cubic-bezier(0.4, 0, 1, 1) forwards'});
                    btnToggleChannelInfo.removeEventListener('click', enableChannelInfoAnimation);
                }
            }

            if (url.pathname === chatPathName) {
                if (
                    url.searchParams.get('channelId') ||
                    url.searchParams.get('userId')
                ) {
                    clearTimeout(timeout);
                    applyDMBodyEvent();
                    timeout = setTimeout(() => {
                        btnToggleChannelInfo = document.querySelector('#content-write-message > .direct-message-main .group-button-chat > div:nth-child(2)');
                        if (btnToggleChannelInfo) btnToggleChannelInfo.addEventListener('click', enableChannelInfoAnimation);
                    }, 500);
                }
            } else {
                cancelAnimationFrame(enableLGFrame);
                clearTimeout(dmBodySelectorTimeout);
                clearTimeout(timeout);
                removeBodyDMEvent();
                if (btnToggleChannelInfo) btnToggleChannelInfo.removeEventListener('click', enableChannelInfoAnimation);
                cleanup();
                window.removeEventListener("urlchange", onUrlChanges);
            }
        }

        const { abort, signal } = new AbortController();
        window.addEventListener("channel_members_loaded", () => {
            onUrlChanges();
            abort();
        }, {signal})
        window.addEventListener("urlchange", onUrlChanges);
    }
})();

(async () => {
    let indexedDBData;
    while(true) {
        try {
            console.log('getting localforage info...');
            indexedDBData = await getIndexedDBData();
            if (indexedDBData)
                break;
        } catch (e) {
            await new Promise((resolve) => setTimeout(() => resolve(), 300));
        }
    }

    try {
        console.log('INDEXED_DB: ', indexedDBData);
        const theme = JSON.parse(indexedDBData?.ThemeColor) ?? {};
        const themeColor = theme.Color;
        const colorScheme = themeColor === 'dark_theme' ? 'dark' : 'light';
        sessionStorage.setItem('color_scheme', colorScheme);
        sessionStorage.setItem('class_prefix', colorScheme === 'dark' ? 'darkTheme' : 'cqTheme');

        document.body.setAttribute('data-theme', themeColor);
        if (themeColor === 'cq_theme') {
            const darkThemeStyleSheet = document.querySelector('#dark_theme_variable');
            if (darkThemeStyleSheet)
                darkThemeStyleSheet.remove();

            const alreadyLoaded = document.querySelector('#light_theme_variable');
            if (alreadyLoaded)
                return;

            appendStyleSheet(`light_theme_variable`, `${CDN_BASE_URL}@${CDNSHA}/light${MINIFIED ? '.min' : ''}.css?v=${SHA_SHORTEN}`);
            return;
        }

        if (themeColor === 'dark_theme') {
            const lightThemeStyleSheet = document.querySelector('#light_theme_variable');
            if (lightThemeStyleSheet)
                lightThemeStyleSheet.remove();

            const alreadyLoaded = document.querySelector('#dark_theme_variable');
            if (alreadyLoaded)
                return;

            appendStyleSheet(`dark_theme_variable`, `${CDN_BASE_URL}@${CDNSHA}/dark${MINIFIED ? '.min' : ''}.css`);
            return;
        }
    } catch (e) {
        console.log(e);
    }
})();
// const res = {
//     "translation": "Bạn có thể cung cấp URL cho g không?",
//     "sentences": [
//     {
//         "trans": "Bạn có thể cung cấp URL cho g không?",
//         "orig": "gのURLを頂けませんでしょう"
//     }
// ],
//     "detectedLanguages": {
//     "srclangs": [
//         "ja"
//     ],
//         "srclangsConfidences": [
//         1
//     ],
//         "extendedSrclangs": [
//         "ja"
//     ]
// },
//     "sourceLanguage": "ja",
//     "sourceTransliteration": "G no URL o itadakemasendeshou",
//     "modelMetadata": [
//     {
//         "backends": [
//             "NMT",
//             "NMT"
//         ],
//         "modelSpecifications": [
//             {
//                 "modelLabel": "ML_PROD",
//                 "modelNamespace": "MN_LF"
//             },
//             {
//                 "modelLabel": "ML_PROD",
//                 "modelNamespace": "MN_LF"
//             }
//         ]
//     }
// ]
// }
