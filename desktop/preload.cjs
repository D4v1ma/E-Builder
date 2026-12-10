// Tells the game it is running as the desktop build.
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('EBUILDER_PLATFORM', 'desktop');
