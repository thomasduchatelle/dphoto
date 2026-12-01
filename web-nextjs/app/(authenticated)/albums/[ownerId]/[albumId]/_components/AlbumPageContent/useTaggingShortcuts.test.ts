import {taggingShortcutOf} from "./useTaggingShortcuts";

function keydown(key: string, init: KeyboardEventInit = {}, target: HTMLElement = document.body): KeyboardEvent {
    const event = new KeyboardEvent("keydown", {key, ...init});
    Object.defineProperty(event, "target", {value: target});
    return event;
}

function element(html: string): HTMLElement {
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);
    return container.querySelector("[data-target]") as HTMLElement;
}

describe("taggingShortcutOf", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it.each([
        {name: "t toggles tagging mode", event: () => keydown("t"), taggingMode: false, want: "toggle"},
        {name: "t toggles tagging mode off", event: () => keydown("t"), taggingMode: true, want: "toggle"},
        {name: "T with caps lock toggles tagging mode", event: () => keydown("T"), taggingMode: false, want: "toggle"},
        {name: "Escape exits tagging mode", event: () => keydown("Escape"), taggingMode: true, want: "exit"},
        {name: "Escape does nothing out of tagging mode", event: () => keydown("Escape"), taggingMode: false, want: undefined},
        {name: "t with Shift is not the shortcut", event: () => keydown("T", {shiftKey: true}), taggingMode: false, want: undefined},
        {name: "t with Ctrl is left to the browser", event: () => keydown("t", {ctrlKey: true}), taggingMode: false, want: undefined},
        {name: "t with Cmd is left to the browser", event: () => keydown("t", {metaKey: true}), taggingMode: false, want: undefined},
        {name: "t with Alt is left to the browser", event: () => keydown("t", {altKey: true}), taggingMode: false, want: undefined},
        {name: "t held down only toggles once", event: () => keydown("t", {repeat: true}), taggingMode: false, want: undefined},
        {name: "t typed in an input is ignored", event: () => keydown("t", {}, element(`<input data-target/>`)), taggingMode: false, want: undefined},
        {name: "t typed in a textarea is ignored", event: () => keydown("t", {}, element(`<textarea data-target></textarea>`)), taggingMode: false, want: undefined},
        {
            name: "t typed in an editable element is ignored",
            event: () => keydown("t", {}, element(`<div contenteditable="true"><span data-target>date</span></div>`)),
            taggingMode: false,
            want: undefined,
        },
        {
            name: "t pressed in a dialog is left to the dialog",
            event: () => keydown("t", {}, element(`<div role="dialog"><button data-target>Close</button></div>`)),
            taggingMode: false,
            want: undefined,
        },
        {
            name: "t pressed while a dialog is open is ignored, wherever the focus is",
            event: () => {
                element(`<div role="dialog"><span data-target>viewer</span></div>`);
                return keydown("t");
            },
            taggingMode: false,
            want: undefined,
        },
        {
            name: "Escape pressed while a dialog is open is left to the dialog",
            event: () => {
                element(`<div role="dialog"><span data-target>viewer</span></div>`);
                return keydown("Escape");
            },
            taggingMode: true,
            want: undefined,
        },
        {name: "other keys are ignored", event: () => keydown("a"), taggingMode: true, want: undefined},
    ])("$name", ({event, taggingMode, want}) => {
        expect(taggingShortcutOf(event(), taggingMode)).toEqual(want);
    });
});
