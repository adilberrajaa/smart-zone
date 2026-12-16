module.exports = {
    flowFile: 'flows.json',
    flowFilePretty: true,
    functionGlobalContext: { campus: require("./campus.js") },
    uiPort: process.env.PORT || 1880,

    // Allow browser requests from the Nginx dashboard (http://localhost:8080)
    httpNodeCors: {
        origin: "*",
        methods: "GET,PUT,POST,DELETE,OPTIONS"
    },

    logging: {
        console: {
            level: "info",
            metrics: false,
            audit: false
        }
    },

    editorTheme: {
        projects: {
            enabled: false
        }
    }
};
