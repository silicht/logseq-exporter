function createModel() {
    return {
        async exportToMarkdown() {
            const page = await logseq.Editor.getCurrentPage()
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
                pageBlocks = await logseq.Editor.getCurrentPage()
                pageBlocks['children'] = await logseq.Editor.getCurrentPageBlocksTree()
            }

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
                            const block = await logseq.Editor.getBlock(item)
                            if (block) {
                                values.push(block.content)
                            }
                        }
                        markdownContent += `| **${propertyName}** | ${values.join(', ')} |\n`
                    } else {
                        if (value > 2147483647) {
                            const date = new Date(value)
                            markdownContent += `| **${propertyName}** | ${date.toISOString()} |\n`
                        } else {
                            const block = await logseq.Editor.getBlock(value)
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
            markdownContent += convertBlocksToMarkdown(pageBlocks.children)

            // replace block references with content
            const uuidRegex = /\[\[(?<uuid>[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\]\]/gm
            const uuids = markdownContent.matchAll(uuidRegex)
            for (const match of uuids) {
                const uuid = match.groups.uuid
                const block = await logseq.Editor.getBlock(uuid)
                if (block) {
                    markdownContent = markdownContent.replace(`[[${uuid}]]`, `[[${block.content}]]`)
                }
            }

            console.log(markdownContent)
        }
    }
}


function main() {
    const model = createModel()

    logseq.App.registerCommandPalette({
        key: 'export-to-markdown',
        label: 'Export to Markdown'
    }, async () => {
        await model.exportToMarkdown()
    })
}

logseq.ready(createModel(), main).catch(console.error)
