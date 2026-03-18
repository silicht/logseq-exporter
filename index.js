function createModel() {
    return {
        async openExporter() {
            const btnCopy = document.getElementById('copy-to-clipboard')
            const selectElement = document.getElementById('template-select')
            const inputTemplateName = document.getElementById('new-template')
            const templateEditor = document.getElementById('template-editor')
            const isHtmlCheckbox = document.getElementById('is-html')
            const jsonDataElement = document.getElementById('json-data')
            const btnDeleteTemplate = document.getElementById('delete-template')
            const btnCreateTemplate = document.getElementById('create-template')
            const htmlOutput = document.getElementById('html-output')
            const templateOutput = document.getElementById('template-output')
            const btnClose = document.getElementById('close-btn')
            const btnPrint = document.getElementById('print-btn')

            const currentPage = await logseq.Editor.getCurrentPage()
            const page = await getBlockTree(currentPage)
            const jsonPage = await getJsonPage(page)

            // clipboard copy
            btnCopy.addEventListener('click', () => {
                const markdownElement = document.getElementById('template-output')
                navigator.clipboard.writeText(markdownElement.textContent)
                btnCopy.textContent = 'Copied!'
                setTimeout(() => {
                    btnCopy.textContent = 'Copy to Clipboard'
                }, 2000)
            }, false)

            // close button
            btnClose.addEventListener('click', () => {
                logseq.hideMainUI()
            }, false)

            // template management
            let templates = await getAllTemplates()
            if (Object.keys(templates).length === 0) {
                console.log('No templates found, creating a default one...')
                await saveTemplate('test', { "html": true }, "{{page.title}}\n\n")
                templates = await getAllTemplates()
            }

            // template select
            selectElement.addEventListener('change', async () => {
                await updateEditorContent(selectElement.value)
                await renderTemplate(selectElement.value)
                const isHtml = templates[selectElement.value]?.html || false
                isHtmlCheckbox.checked = isHtml
            })
            function updateTemplateSelect(templates) {
                selectElement.innerHTML = '' // Clear existing options
                for (const [templateName, options] of Object.entries(templates)) {
                    const option = document.createElement('option')
                    option.value = templateName
                    option.textContent = templateName
                    selectElement.appendChild(option)
                }
            }

            // template editor
            async function updateEditorContent(templateName) {
                const templateContent = await getTemplateContent(templateName)
                templateEditor.value = templateContent || ''
            }
            templateEditor.addEventListener('input', async () => {
                const templateName = selectElement.value
                const isHtml = isHtmlCheckbox.checked
                await saveTemplate(templateName, { "html": isHtml }, templateEditor.value)
                await renderTemplate(selectElement.value)
            })

            // template rendering with rate limiting
            let lastRendered = +new Date()
            jsonDataElement.textContent = JSON.stringify(jsonPage, null, 2)
            async function renderTemplate(templateName) {
                const now = +new Date();
                if (now - lastRendered > 1000) { // 1 second
                    lastRendered = now;

                    const templateContent = await getTemplateContent(templateName)

                    Handlebars.registerHelper('indentation', function (depth) {
                        return ' '.repeat(depth * 2)
                    })
                    Handlebars.registerHelper('repeat', function (n, char) {
                        return char.repeat(n)
                    })

                    Handlebars.registerHelper("DateToLocaleString", function (datetime) {
                        const date = new Date(datetime)
                        return date.toLocaleString()
                    });

                    const compiledTemplate = Handlebars.compile(templateContent, { preventIndent: false })
                    let renderedContent = compiledTemplate({ page: jsonPage })
                    renderedContent = await replaceUuids(renderedContent)
                    if (templates[templateName]?.html) {
                        htmlOutput.style.display = 'block'
                        templateOutput.style.display = 'none'
                        htmlOutput.innerHTML = renderedContent
                    } else {
                        htmlOutput.style.display = 'none'
                        templateOutput.style.display = 'block'
                        templateOutput.textContent = renderedContent
                    }
                } else {
                    setTimeout(() => renderTemplate(templateName), 1000)
                }
            }

            // print
            btnPrint.addEventListener('click', () => {
                window.print()
            })

            // template management buttons
            btnCreateTemplate.addEventListener('click', async () => {
                const templateName = inputTemplateName.value.trim()
                if (templateName) {
                    await saveTemplate(templateName, { "html": true }, "{{page.title}}\n\n")
                    templates = await getAllTemplates()
                    updateTemplateSelect(templates)
                    inputTemplateName.value = ''
                }
            })
            btnDeleteTemplate.addEventListener('click', async () => {
                const templateName = selectElement.value
                if (templateName) {
                    await deleteTemplate(templateName)
                    templates = await getAllTemplates()
                    updateTemplateSelect(templates)
                }
            })
            isHtmlCheckbox.addEventListener('change', async () => {
                const templateName = selectElement.value
                const isHtml = isHtmlCheckbox.checked
                await saveTemplate(templateName, { "html": isHtml }, templateEditor.value)
                await renderTemplate(templateName)
            })

            updateTemplateSelect(templates)
            await updateEditorContent(selectElement.value)
            await renderTemplate(selectElement.value)

            logseq.showMainUI()
        },
    }

    async function getBlockTree(page) {
        let pageBlocks = null;
        if (page['page']) {
            // If the page is a block reference, we need to find the corresponding block in the parent page's block tree
            const parentBlockTree = await logseq.Editor.getPageBlocksTree(page['page'])
            function findBlockByPage(blocks, pageId) {
                for (const block of blocks) {
                    if (block.id === pageId) {
                        return block
                    }
                    if (block.children && block.children.length > 0) {
                        const found = findBlockByPage(block.children, pageId)
                        if (found) {
                            return found
                        }
                    }
                }
                return null
            }
            pageBlocks = findBlockByPage(parentBlockTree, page.id)
        } else {
            // If it's a regular page, we can get its block tree directly
            pageBlocks = page
            pageBlocks['children'] = await logseq.Editor.getPageBlocksTree(page.id)
        }
        return pageBlocks
    }

    async function getJsonPage(page, levelAfterHeading = 0) {
        const jsonPage = {
            fullTitle: page.fullTitle,
            title: page.title,
            content: page.content,
            id: page.id,
            createdAt: page.createdAt,
            updatedAt: page.updatedAt,
            level: page.level,
            levelAfterHeading: levelAfterHeading,
        }
        if (page.tags) {
            jsonPage.tags = []
            for (const tagId of page.tags) {
                const tag = await logseq.Editor.getTag(tagId)
                if (tag) {
                    jsonPage.tags.push(tag.title)
                }
            }
        }

        if (page[':logseq.property/heading']) {
            jsonPage.heading = page[':logseq.property/heading']
        }

        if (page[':logseq.property.asset/type'] && ['png', 'jpg', 'jpeg', 'gif'].includes(page[':logseq.property.asset/type'])) {
            jsonPage.createdFromProperty = page[':logseq.property/created-from-property']
            const url = encodeURI(`file:///${(await logseq.App.getCurrentGraph()).path}/assets/${page.uuid}.${page[':logseq.property.asset/type']}`)
            jsonPage.image = {
                type: page[':logseq.property.asset/type'],
                url: url
            }
        }

        jsonPage.properties = {}
        for (const [key, value] of Object.entries(page)) {
            const property = await logseq.Editor.getProperty(key)
            const propertyName = property ? property['title'] : key

            if (![':logseq.property/created-by-ref'].includes(key)) {
                if (key.toLowerCase().includes("property")) {
                    if (Array.isArray(value)) {
                        let values = []
                        for (const item of value) {
                            const propertyValue = await getPropertyValue(key, item)
                            if (propertyValue !== null) {
                                values.push(propertyValue)
                            }
                        }
                        jsonPage.properties[propertyName] = values
                    } else {
                        const propertyValue = await getPropertyValue(key, value)
                        if (propertyValue !== null) {
                            jsonPage.properties[propertyName] = propertyValue
                        }
                    }
                }
            }
        }

        if (page.children) {
            jsonPage.children = await Promise.all(page.children.map(async (child) => {
                return await getJsonPage(child, jsonPage.heading ? 0 : levelAfterHeading + 1)
            }))
        }
        return jsonPage
    }

    async function getPropertyValue(key, value) {
        const id = typeof value === 'object' ? value.id : value
        if (id > 2147483647) {
            const date = new Date(id)
            return date.toISOString()
        } else if (key === ':logseq.property/heading') {
            return null
        } else {
            const block = await logseq.Editor.getBlock(id)
            if (block) {
                return block.content
            }
        }
    }

    async function replaceUuids(markdownContent) {
        const uuidRegex = /\[\[(?<uuid>[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\]\]/gm;
        const uuids = markdownContent.matchAll(uuidRegex);
        for (const match of uuids) {
            const uuid = match.groups.uuid;
            const block = await logseq.Editor.getBlock(uuid);
            if (block) {
                markdownContent = markdownContent.replace(`[[${uuid}]]`, `[[${block.content}]]`);
            }
        }
        return markdownContent;
    }

    async function getAllTemplates() {
        const storage = await logseq.Assets.makeSandboxStorage()

        try {
            let templates = await storage.getItem('templates.json')
            templates = templates ? JSON.parse(templates) : {}
            return templates
        } catch (error) {
            await storage.setItem('templates.json', JSON.stringify({}))
            return {}
        }
    }

    async function saveTemplate(name, options, content) {
        const storage = await logseq.Assets.makeSandboxStorage()

        let templates = await storage.getItem('templates.json')
        templates = templates ? JSON.parse(templates) : {}
        templates[name] = options
        await storage.setItem('templates.json', JSON.stringify(templates))

        await storage.setItem(`${name}.hbs`, content)
    }

    async function deleteTemplate(name) {
        const storage = await logseq.Assets.makeSandboxStorage()

        let templates = await storage.getItem('templates.json')
        templates = templates ? JSON.parse(templates) : {}
        delete templates[name]
        await storage.setItem('templates.json', JSON.stringify(templates))

        await storage.removeItem(`${name}.hbs`)
    }

    async function getTemplateContent(name) {
        const storage = await logseq.Assets.makeSandboxStorage()
        return await storage.getItem(`${name}.hbs`)
    }
}


function main() {
    logseq.setMainUIInlineStyle({
        position: 'fixed',
        zIndex: 12,
    })

    logseq.App.registerUIItem('toolbar', {
        key: 'exporter-open',
        template: '<a data-on-click="openExporter" class="button"><i class="ti ti-file-export"></i></a>',
    })

    const model = createModel()

    logseq.App.registerCommandPalette({
        key: 'open-exporter',
        label: 'Open Logseq Exporter',
    }, async () => {
        await model.openExporter()
    })
}

logseq.ready(createModel(), main).catch(console.error)
