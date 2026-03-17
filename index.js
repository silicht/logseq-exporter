function createModel() {
    return {
        async exportToMarkdown() {
            const currentPage = await logseq.Editor.getCurrentPage()
            const page = await getBlockTree(currentPage)

            console.log('Exporting page:', page)

            // add title and tags
            let markdownContent = `# ${page.title}\n`
            let tags = []
            for (const tagId of page.tags) {
                const tag = await logseq.Editor.getTag(tagId)
                if (tag && tag.title.toLowerCase() !== 'page') {
                    tags.push(tag.title)
                }
            }
            const createdAt = new Date(page.createdAt)
            const updatedAt = new Date(page.updatedAt)
            markdownContent += `Tags: ${tags.map(tag => `#${tag}`).join(', ')} - Created: ${createdAt.toLocaleString()}, Updated: ${updatedAt.toLocaleString()}\n\n`

            // add properties
            markdownContent += '| Property | Value |\n'
            markdownContent += '|---|---|\n'
            for (const [key, value] of Object.entries(page)) {
                const property = await logseq.Editor.getProperty(key)
                const propertyName = property ? property['title'] : key
                if (key.toLowerCase().includes("property")) {
                    if (Array.isArray(value)) {
                        let values = []
                        for (const item of value) {
                            const id = typeof item === 'object' ? item.id : item
                            const block = await logseq.Editor.getBlock(id)
                            if (block) {
                                values.push(block.content)
                            }
                        }
                        markdownContent += `| **${propertyName}** | ${values.join(', ')} |\n`
                    } else {
                        const id = typeof value === 'object' ? value.id : value
                        if (id > 2147483647) {
                            const date = new Date(id)
                            markdownContent += `| **${propertyName}** | ${date.toISOString()} |\n`
                        } else {
                            const block = await logseq.Editor.getBlock(id)
                            if (block) {
                                markdownContent += `| **${propertyName}** | ${block.content} |\n`
                            }
                        }
                    }
                }
            }
            markdownContent += '\n'

            // add content
            const currentGraph = await logseq.App.getCurrentGraph()
            function convertBlocksToMarkdown(blocks, indent = 0) {
                let markdown = ''
                blocks.forEach(block => {
                    if (block[':logseq.property/heading']) {
                        const headingLevel = block[':logseq.property/heading']
                        markdown += `\n${'#'.repeat(headingLevel)} ${block.content}\n\n`
                        indent = -1 // Reset indentation for heading blocks
                    } else if (block[':logseq.property.asset/type']) {
                        const assetType = block[':logseq.property.asset/type']
                        const indentation = '  '.repeat(indent)
                        if (assetType === 'png') {
                            const encodedUrl = encodeURI(`file:///${currentGraph.path}/assets/${block.uuid}.png`)
                            markdown += `${indentation}- ![${block.content}](${encodedUrl})\n`
                        } else {
                            const encodedUrl = encodeURI(`file:///${currentGraph.path}/assets/${block.content}`)
                            markdown += `${indentation}- [${block.content}](${encodedUrl})\n`
                        }
                    } else {
                        if (!block[':logseq.property/created-from-property']) {
                            if (indent === -1) {
                                markdown += `${block.content}\n`
                            } else {
                                const indentation = '  '.repeat(indent)
                                markdown += `${indentation}- ${block.content}\n`
                            }
                        }
                    }
                    if (block.children && block.children.length > 0) {
                        markdown += convertBlocksToMarkdown(block.children, indent + 1)
                    }
                })
                return markdown
            }
            markdownContent += convertBlocksToMarkdown(page.children)

            // replace block references with content
            markdownContent = await replaceUuids(markdownContent);

            return markdownContent
        },

        async openExporter() {
            const markdownContent = await this.exportToMarkdown()
            const markdownElement = document.getElementById('markdown-content')
            markdownElement.textContent = markdownContent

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

    const btnClose = document.getElementById('close-btn')
    btnClose.addEventListener('click', () => {
        logseq.hideMainUI()
    }, false)

    const btnCopy = document.getElementById('copy-to-clipboard')
    btnCopy.addEventListener('click', () => {
        const markdownElement = document.getElementById('markdown-content')
        navigator.clipboard.writeText(markdownElement.textContent)
        btnCopy.textContent = 'Copied!'
        setTimeout(() => {
            btnCopy.textContent = 'Copy to Clipboard'
        }, 2000)
    }, false)

    const model = createModel()

    logseq.App.registerCommandPalette({
        key: 'open-exporter',
        label: 'Open Logseq Exporter',
    }, async () => {
        await model.openExporter()
    })
}

logseq.ready(createModel(), main).catch(console.error)
