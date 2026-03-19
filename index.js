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

var templates = {}
var jsonPage = null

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

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        logseq.hideMainUI()
    }
})

// print
btnPrint.addEventListener('click', () => {
    window.print()
})

// template select
selectElement.addEventListener('change', async () => {
    await updateEditorContent(selectElement.value)
    await renderTemplate(selectElement.value)
    const isHtml = templates[selectElement.value]?.html || false
    isHtmlCheckbox.checked = isHtml
    logseq.updateSettings({ lastUsedTemplate: selectElement.value })
})
function updateTemplateSelect() {
    selectElement.innerHTML = '' // Clear existing options
    for (const [templateName, options] of Object.entries(templates)) {
        const option = document.createElement('option')
        option.value = templateName
        option.textContent = templateName
        selectElement.appendChild(option)
    }
    const lastUsedTemplate = logseq.settings?.lastUsedTemplate
    if (lastUsedTemplate && templates[lastUsedTemplate]) {
        selectElement.value = lastUsedTemplate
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

Handlebars.registerHelper("listOrValue", function (value) {
    if (Array.isArray(value)) {
        return value.join(', ')
    } else {
        return value
    }
})

Handlebars.registerHelper('inlineHtml', function (content) {
    const boldRegex = /\*\*(.*?)\*\*/g
    const italicRegex = /\*(.*?)\*/g
    const strokethroughRegex = /~~(.*?)~~/g
    const codeRegex = /`(.*?)`/g
    const referenceRegex = /\[\[(.*?)\]\]/g
    content = content.replace(boldRegex, '<strong>$1</strong>')
    content = content.replace(italicRegex, '<em>$1</em>')
    content = content.replace(strokethroughRegex, '<s>$1</s>')
    content = content.replace(codeRegex, '<code>$1</code>')
    content = content.replace(referenceRegex, '<span class="reference">[[$1]]</span>')

    return new Handlebars.SafeString(content)
})

let lastRendered = +new Date()
async function renderTemplate(templateName) {
    // const now = +new Date();
    // if (now - lastRendered > 1000) { // 1 second
    //     lastRendered = now;

    const templateContent = await getTemplateContent(templateName)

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
    // }
}

// template management buttons
btnCreateTemplate.addEventListener('click', async () => {
    const templateName = inputTemplateName.value.trim()
    if (templateName) {
        await saveTemplate(templateName, { "html": true }, "{{page.title}}\n\n")
        templates = await getAllTemplates()
        updateTemplateSelect()
        inputTemplateName.value = ''
    }
})
btnDeleteTemplate.addEventListener('click', async () => {
    const templateName = selectElement.value
    if (templateName) {
        await deleteTemplate(templateName)
        templates = await getAllTemplates()
        updateTemplateSelect()
    }
})
isHtmlCheckbox.addEventListener('change', async () => {
    const templateName = selectElement.value
    const isHtml = isHtmlCheckbox.checked
    console.log(`Template ${templateName} is now ${isHtml ? 'HTML' : 'Markdown'}`)
    await saveTemplate(templateName, { "html": isHtml }, templateEditor.value)
    templates = await getAllTemplates()
    await renderTemplate(templateName)
})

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
            const id = typeof tagId === 'object' ? tagId.id : tagId
            const tag = await logseq.Editor.getTag(id)
            if (tag) {
                jsonPage.tags.push(tag.title)
            }
        }
    }

    if (page[':logseq.property/heading']) {
        jsonPage.heading = page[':logseq.property/heading']
    }
    if (page[':logseq.property.node/display-type'] && page[':logseq.property.node/display-type'] === 'code') {
        jsonPage.code = page[':logseq.property.code/lang'] || 'plaintext'
    }

    if (page[':logseq.property.asset/type'] && ['png', 'jpg', 'jpeg', 'gif'].includes(page[':logseq.property.asset/type'])) {
        jsonPage.createdFromProperty = page[':logseq.property/created-from-property']
        const url = encodeURI(`file:///${(await logseq.App.getCurrentGraph()).path}/assets/${page.uuid}.${page[':logseq.property.asset/type']}`)
        jsonPage.image = {
            type: page[':logseq.property.asset/type'],
            url: url,
            width: page[':logseq.property.asset/width'],
            height: page[':logseq.property.asset/height'],
            size: page[':logseq.property.asset/size'],
        }
        if (page[':logseq.property.asset/resize-metadata']) {
            jsonPage.image.resizeMetadata = page[':logseq.property.asset/resize-metadata']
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
        return date.toLocaleString()
    } else if ([':logseq.property/heading', ':logseq.property.asset/width', ':logseq.property.asset/height', ':logseq.property.asset/size', ':logseq.property.asset/resize-metadata'].includes(key)) {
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

async function loadDefaultTemplates() {
    var request = new XMLHttpRequest()
    request.open('GET', 'default-templates/templates.json', false)
    request.send()
    if (request.status === 200) {
        const defaultTemplates = JSON.parse(request.responseText)
        for (const [name, options] of Object.entries(defaultTemplates)) {
            var templateRequest = new XMLHttpRequest()
            templateRequest.open('GET', `default-templates/${name}.hbs`, false)
            templateRequest.send()
            if (templateRequest.status === 200) {
                await saveTemplate(name, options, templateRequest.responseText)
            }
        }
    }
}


function createModel() {
    return {
        async openExporter() {
            const currentPage = await logseq.Editor.getCurrentPage()
            const page = await getBlockTree(currentPage)
            jsonPage = await getJsonPage(page)
            jsonDataElement.textContent = JSON.stringify(jsonPage, null, 2)

            // template management
            templates = await getAllTemplates()
            if (Object.keys(templates).length === 0) {
                console.log('No templates found, load defaults...')
                await loadDefaultTemplates()
                templates = await getAllTemplates()
            }

            updateTemplateSelect()
            await updateEditorContent(selectElement.value)
            await renderTemplate(selectElement.value)

            logseq.showMainUI()
        },
    }

}

const settingsSchema = [
    {
        key: 'lastUsedTemplate',
        type: 'string',
        default: 'HTML',
        title: 'Last Used Template',
        description: 'The last template used for exporting',
    }
]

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

logseq.useSettingsSchema(settingsSchema).ready(createModel(), main).catch(console.error)
