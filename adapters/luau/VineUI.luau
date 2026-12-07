--!strict

local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local TextService = game:GetService("TextService")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")

export type Theme = "dark" | "light"
export type Value = boolean | number | string
export type ThemeToken = "panel" | "rail" | "surface" | "hover" | "text" | "muted" | "line"
    | "accent" | "switchOff" | "switchOn" | "thumbOff" | "thumbOn"
export type ThemeTokens = {
    panel: Color3?, rail: Color3?, surface: Color3?, hover: Color3?, text: Color3?, muted: Color3?,
    line: Color3?, accent: Color3?, switchOff: Color3?, switchOn: Color3?, thumbOff: Color3?, thumbOn: Color3?,
}
export type WindowOptions = {
    parent: PlayerGui?,
    id: string?,
    title: string?,
    brand: string?,
    logoImage: string?,
    theme: Theme?,
    tokens: { dark: ThemeTokens?, light: ThemeTokens? }?,
    onClose: (() -> ())?,
    width: number?,
    height: number?,
    displayOrder: number?,
    reducedMotion: (boolean | "system")?,
}
export type TabOptions = { id: string, label: string, icon: string? }
export type GroupOptions = { id: string, label: string }
export type ControlOptions = { id: string, label: string, description: string? }
export type ToggleOptions = ControlOptions & { value: boolean?, onChange: ((boolean) -> ())? }
export type SliderOptions = ControlOptions & {
    min: number?, max: number?, step: number?, value: number?, onChange: ((number) -> ())?,
}
export type SelectOption = { value: string, label: string }
export type SelectOptions = ControlOptions & {
    options: { SelectOption }, value: string?, onChange: ((string) -> ())?,
}
export type InputOptions = ControlOptions & { value: string?, placeholder: string?, onChange: ((string) -> ())? }
export type ButtonOptions = ControlOptions & { onClick: (() -> ())? }
export type LabelOptions = ControlOptions & { value: string? }
export type SetOptions = { emit: boolean? }
export type Snapshot = { version: number, theme: Theme, selectedTab: string?, values: { [string]: Value } }
export type ChangeEvent = { type: "change", id: string, value: Value }
export type ClickEvent = { type: "click", id: string }
export type Event = ChangeEvent | ClickEvent
export type Group = {
    AddToggle: (self: Group, options: ToggleOptions) -> (),
    AddSlider: (self: Group, options: SliderOptions) -> (),
    AddSelect: (self: Group, options: SelectOptions) -> (),
    AddInput: (self: Group, options: InputOptions) -> (),
    AddButton: (self: Group, options: ButtonOptions) -> (),
    AddLabel: (self: Group, options: LabelOptions) -> (),
}
export type Tab = { AddGroup: (self: Tab, options: GroupOptions) -> Group }
export type Window = {
    AddTab: (self: Window, options: TabOptions) -> Tab,
    SelectTab: (self: Window, id: string) -> (),
    SetValue: (self: Window, id: string, value: Value, options: SetOptions?) -> (),
    GetValue: (self: Window, id: string) -> Value,
    SetTheme: (self: Window, theme: Theme) -> (),
    SetMinimized: (self: Window, minimized: boolean) -> (),
    SetSidebarCollapsed: (self: Window, collapsed: boolean) -> (),
    Snapshot: (self: Window) -> Snapshot,
    Restore: (self: Window, snapshot: Snapshot) -> (),
    OnChange: (self: Window, listener: (ChangeEvent) -> ()) -> (() -> ()),
    OnClick: (self: Window, listener: (ClickEvent) -> ()) -> (() -> ()),
    Destroy: (self: Window) -> (),
}

type Control = {
    value: Value,
    normalize: (Value) -> Value,
    render: (Value) -> (),
    onChange: ((Value) -> ())?,
}
type TabView = { page: ScrollingFrame, highlight: (boolean) -> () }
type Gesture = {
    input: InputObject,
    mouse: boolean,
    move: (Vector2) -> (),
    finish: ((Vector2) -> ())?,
    cleanup: (() -> ())?,
}
type Letter = { frame: Frame, scale: UIScale, rest: UDim2 }
type ChoiceMenu = { root: Frame, connections: { RBXScriptConnection }, anchor: GuiButton? }
type Palette = { [string]: Color3 }

local MARGIN = 8
local HEADER_HEIGHT = 44
local ACTION_SIZE = 36
local TOUCH_ACTION_SIZE = 44
local FOOTER_PADDING = 4
local NAV_ICON_CENTER = 24
local NAV_PADDING = 6
local BUBBLE_SIZE = 44
local MIN_WIDTH = 310
local MIN_HEIGHT = 214
local DEFAULT_WIDTH = 514
local DEFAULT_HEIGHT = 340
local FONT = Enum.Font.BuilderSans
local FONT_BOLD = Enum.Font.BuilderSansBold
local FONT_MONO = Enum.Font.RobotoMono
local MAX_SAFE_NUMBER = 9007199254740991
local BASE_TOKENS: { [string]: Palette } = {
    dark = {
        panel = Color3.fromRGB(16, 16, 16), rail = Color3.fromRGB(16, 16, 16),
        surface = Color3.fromRGB(27, 27, 27), hover = Color3.fromRGB(39, 39, 39),
        text = Color3.fromRGB(240, 240, 240), muted = Color3.fromRGB(181, 181, 181),
        line = Color3.fromRGB(54, 54, 54), accent = Color3.fromRGB(240, 240, 240),
        switchOff = Color3.fromRGB(48, 48, 48), switchOn = Color3.fromRGB(237, 237, 237),
        thumbOff = Color3.fromRGB(223, 223, 223), thumbOn = Color3.fromRGB(38, 38, 38),
    },
    light = {
        panel = Color3.fromRGB(255, 255, 255), rail = Color3.fromRGB(250, 250, 250),
        surface = Color3.fromRGB(245, 245, 245), hover = Color3.fromRGB(237, 237, 237),
        text = Color3.fromRGB(23, 23, 23), muted = Color3.fromRGB(99, 99, 99),
        line = Color3.fromRGB(222, 222, 222), accent = Color3.fromRGB(23, 23, 23),
        switchOff = Color3.fromRGB(212, 212, 212), switchOn = Color3.fromRGB(32, 32, 32),
        thumbOff = Color3.fromRGB(255, 255, 255), thumbOn = Color3.fromRGB(255, 255, 255),
    },
}
local NAV_ICONS: { [string]: string } = {
    settings = "≡", sliders = "≡", tool = "◆", info = "i", overview = "⊞", star = "★", layers = "▰",
}

local function validId(id: string): boolean
    return typeof(id) == "string" and #id > 0 and #id <= 128 and id:match("^[A-Za-z0-9_.:%-]+$") ~= nil
end

local function finite(number: number): boolean
    return typeof(number) == "number" and number == number and math.abs(number) <= MAX_SAFE_NUMBER
end

local function validTheme(theme: Theme): boolean
    return theme == "dark" or theme == "light"
end

local function checkedText(value: string, name: string): string
    assert(typeof(value) == "string" and utf8.len(value) ~= nil, name .. " must be UTF-8 text")
    return value
end

local function optionalNumber(value: number?, defaultValue: number, name: string): number
    if value == nil then
        return defaultValue
    end
    assert(finite(value), name .. " must be finite")
    return value
end

local function optionalBoolean(value: boolean?, defaultValue: boolean, name: string): boolean
    if value == nil then
        return defaultValue
    end
    assert(typeof(value) == "boolean", name .. " must be a boolean")
    return value
end

local function formatValue(value: Value): string
    if typeof(value) == "number" then
        return string.format("%.10g", value)
    end
    return tostring(value)
end

local function pointer(input: InputObject): Vector2
    return Vector2.new(input.Position.X, input.Position.Y)
end

local function frame(parent: Instance, name: string, size: UDim2, position: UDim2?): Frame
    local object = Instance.new("Frame")
    object.Name = name
    object.BackgroundTransparency = 1
    object.BorderSizePixel = 0
    object.Size = size
    object.Position = position or UDim2.fromOffset(0, 0)
    object.Parent = parent
    return object
end

local function round(parent: Instance, radius: number)
    local corner = Instance.new("UICorner")
    corner.CornerRadius = UDim.new(0, radius)
    corner.Parent = parent
end

local function label(parent: Instance, name: string, value: string, size: UDim2, position: UDim2, textSize: number, font: Enum.Font?): TextLabel
    local object = Instance.new("TextLabel")
    object.Name = name
    object.BackgroundTransparency = 1
    object.BorderSizePixel = 0
    object.RichText = false
    object.TextTruncate = Enum.TextTruncate.AtEnd
    object.TextXAlignment = Enum.TextXAlignment.Left
    object.TextYAlignment = Enum.TextYAlignment.Center
    object.Font = font or FONT
    object.Text = value
    object.TextSize = textSize
    object.Size = size
    object.Position = position
    object.Parent = parent
    return object
end

local function button(parent: Instance, name: string, size: UDim2, position: UDim2?): TextButton
    local object = Instance.new("TextButton")
    object.Name = name
    object.Active = true
    object.AutoButtonColor = false
    object.BackgroundTransparency = 1
    object.BorderSizePixel = 0
    object.Text = ""
    object.Size = size
    object.Position = position or UDim2.fromOffset(0, 0)
    object.Parent = parent
    return object
end

local function scroller(parent: Instance, name: string, size: UDim2, position: UDim2): ScrollingFrame
    local object = Instance.new("ScrollingFrame")
    object.Name = name
    object.Active = true
    object.BackgroundTransparency = 1
    object.BorderSizePixel = 0
    object.ClipsDescendants = true
    object.CanvasSize = UDim2.fromOffset(0, 0)
    object.AutomaticCanvasSize = Enum.AutomaticSize.Y
    object.ScrollingDirection = Enum.ScrollingDirection.Y
    object.ScrollBarThickness = 3
    object.VerticalScrollBarInset = Enum.ScrollBarInset.ScrollBar
    object.Size = size
    object.Position = position
    object.Parent = parent
    return object
end

local function stack(parent: Instance, gap: number)
    local layout = Instance.new("UIListLayout")
    layout.Padding = UDim.new(0, gap)
    layout.SortOrder = Enum.SortOrder.LayoutOrder
    layout.Parent = parent
end

local function padding(parent: Instance, horizontal: number, top: number, bottom: number)
    local layout = Instance.new("UIPadding")
    layout.PaddingLeft = UDim.new(0, horizontal)
    layout.PaddingRight = UDim.new(0, horizontal)
    layout.PaddingTop = UDim.new(0, top)
    layout.PaddingBottom = UDim.new(0, bottom)
    layout.Parent = parent
end

local function invoke<Args...>(callback: (Args...) -> (), ...: Args...)
    local thread = coroutine.create(callback)
    local ok, failure = coroutine.resume(thread, ...)
    if not ok then
        local printable, message = pcall(tostring, failure)
        warn("Vine UI callback: " .. (if printable then message else "Unprintable error"))
    elseif coroutine.status(thread) ~= "dead" then
        -- Retire a suspended callback before it can resume against disposed UI.
        if not pcall(task.cancel, thread) then
            coroutine.close(thread)
        end
        warn("Vine UI callbacks must return without yielding")
    end
end

local VineUI = {}

function VineUI.CreateWindow(options: WindowOptions?): Window
    assert(RunService:IsClient(), "Vine UI must run on the Roblox client")
    assert(options == nil or typeof(options) == "table", "Window options must be a table")
    local config: WindowOptions = options or {}
    local id = if config.id == nil then "vine" else config.id
    local titleText = checkedText(if config.title == nil then "Vine" else config.title, "Window title")
    local brand = checkedText(if config.brand == nil then "Vine" else config.brand, "Brand")
    local theme: Theme = if config.theme == nil then "dark" else config.theme
    local motionPreference = config.reducedMotion
    local logoAsset = config.logoImage
    local onClose = config.onClose
    local displayOrder = optionalNumber(config.displayOrder, 20, "Window displayOrder")
    local width = optionalNumber(config.width, DEFAULT_WIDTH, "Window width")
    local height = optionalNumber(config.height, DEFAULT_HEIGHT, "Window height")
    assert(validId(id), "Invalid window id")
    assert(validTheme(theme), "Theme must be dark or light")
    assert(brand ~= "" and (utf8.len(brand) or 0) <= 24, "Brand must contain 1 to 24 characters")
    assert(width > 0 and height > 0 and width <= 10000 and height <= 10000, "Window dimensions must be in (0, 10000]")
    assert(displayOrder % 1 == 0 and displayOrder >= -2147483648 and displayOrder <= 2147483647, "Window displayOrder must be a signed integer")
    assert(motionPreference == nil or motionPreference == "system" or typeof(motionPreference) == "boolean", "Invalid reducedMotion setting")
    assert(logoAsset == nil or (typeof(logoAsset) == "string" and logoAsset:match("^rbxassetid://[1-9][0-9]*$") ~= nil), "logoImage must be an rbxassetid:// URI")
    assert(onClose == nil or typeof(onClose) == "function", "onClose must be a function")

    local palettes: { [string]: Palette } = { dark = table.clone(BASE_TOKENS.dark), light = table.clone(BASE_TOKENS.light) }
    if config.tokens ~= nil then
        assert(typeof(config.tokens) == "table", "Theme token overrides must be a table")
        for paletteName, overrides in pairs(config.tokens) do
            assert((paletteName == "dark" or paletteName == "light") and typeof(overrides) == "table", "Invalid theme token palette")
            for token, color in pairs(overrides) do
                assert(rawget(BASE_TOKENS[paletteName], token) ~= nil and typeof(color) == "Color3", "Invalid theme token")
                palettes[paletteName][token] = color
            end
        end
    end

    local parent = config.parent
    if parent == nil then
        local player = assert(Players.LocalPlayer, "Vine UI requires a local player")
        local playerGui = player:WaitForChild("PlayerGui")
        assert(playerGui:IsA("PlayerGui"), "Vine UI requires PlayerGui")
        parent = playerGui
    end
    assert(typeof(parent) == "Instance" and parent:IsA("PlayerGui"), "parent must be PlayerGui")

    local connections: { RBXScriptConnection } = {}
    local paints: { (Palette) -> () } = {}
    local tweens: { [Tween]: RBXScriptConnection } = {}
    local controls: { [string]: Control } = {}
    local controlIds: { [string]: boolean } = {}
    local tabs: { [string]: TabView } = {}
    local changeListeners: { [number]: (ChangeEvent) -> () } = {}
    local clickListeners: { [number]: (ClickEvent) -> () } = {}
    local deliveries: { [number]: () -> () } = {}
    local deliveryCount = 0
    local delivering = false
    local listenerCount = 0
    local selected: string? = nil
    local palette = palettes[theme]
    local alive = true
    local minimized = false
    local collapsed = false
    local gesture: Gesture? = nil
    local menu: ChoiceMenu? = nil

    local function checkAlive()
        assert(alive, "Vine UI window is destroyed")
    end

    local function keep(connection: RBXScriptConnection)
        table.insert(connections, connection)
    end

    local function paint(callback: (Palette) -> ())
        table.insert(paints, callback)
        callback(palette)
    end

    local function paintText(object: TextLabel, token: ThemeToken)
        paint(function(colors)
            object.TextColor3 = colors[token]
        end)
    end

    local function paintFill(object: GuiObject, token: ThemeToken)
        object.BackgroundTransparency = 0
        paint(function(colors)
            object.BackgroundColor3 = colors[token]
        end)
    end

    local function showHover(object: GuiButton, idle: ThemeToken?)
        local hover = false
        local function refresh(colors: Palette)
            local token = if hover then "hover" else idle
            object.BackgroundTransparency = if token then 0 else 1
            if token then
                object.BackgroundColor3 = colors[token]
            end
        end
        keep(object.MouseEnter:Connect(function()
            if not alive then return end
            hover = true
            refresh(palette)
        end))
        keep(object.MouseLeave:Connect(function()
            if not alive then return end
            hover = false
            refresh(palette)
        end))
        paint(refresh)
    end

    local function releaseTextBox(ancestor: Instance)
        local focused = UserInputService:GetFocusedTextBox()
        if focused and focused:IsDescendantOf(ancestor) then
            focused:ReleaseFocus(false)
        end
    end

    local screen = Instance.new("ScreenGui")
    screen.Name = "VineUI_" .. id
    screen.DisplayOrder = displayOrder
    screen.ResetOnSpawn = false
    screen.ScreenInsets = Enum.ScreenInsets.CoreUISafeInsets
    screen.SafeAreaCompatibility = Enum.SafeAreaCompatibility.None
    screen.ClipToDeviceSafeArea = true
    screen.ZIndexBehavior = Enum.ZIndexBehavior.Sibling

    local safe = frame(screen, "SafeArea", UDim2.fromScale(1, 1))
    local panel = frame(safe, "Panel", UDim2.fromOffset(width, height))
    panel.Active = true
    panel.ClipsDescendants = true
    panel.Visible = false
    round(panel, 12)
    paintFill(panel, "panel")

    local header = frame(panel, "Header", UDim2.new(1, 0, 0, HEADER_HEIGHT))
    local drag = frame(header, "DragArea", UDim2.new(1, -48, 1, 0))
    drag.Active = true
    local wordmark = frame(drag, "Wordmark", UDim2.fromOffset(36, HEADER_HEIGHT))
    local letters: { Letter } = {}
    local cartoony = false

    local function makeMark(container: GuiObject, size: number)
        local mark = frame(container, "Mark", UDim2.fromOffset(size, size), UDim2.fromScale(0.5, 0.5))
        mark.AnchorPoint = Vector2.new(0.5, 0.5)
        local letter = label(mark, "Fallback", "V", UDim2.fromScale(1, 1), UDim2.fromOffset(0, 0), math.floor(size * 0.82), FONT_BOLD)
        letter.TextXAlignment = Enum.TextXAlignment.Center
        letter.Rotation = -9
        paintText(letter, "accent")
        if logoAsset then
            local image = Instance.new("ImageLabel")
            image.Name = "UploadedMark"
            image.BackgroundTransparency = 1
            image.Size = UDim2.fromScale(1, 1)
            image.Image = logoAsset
            image.ScaleType = Enum.ScaleType.Fit
            image.Parent = mark
            local function updateImage()
                if not alive then return end
                letter.Visible = not image.IsLoaded
                image.ImageTransparency = if image.IsLoaded then 0 else 1
            end
            keep(image:GetPropertyChangedSignal("IsLoaded"):Connect(updateImage))
            updateImage()
        end
    end

    local markContainer = frame(wordmark, "Icon", UDim2.fromOffset(34, HEADER_HEIGHT), UDim2.fromOffset(3, 0))
    makeMark(markContainer, 24)
    local fullWord = label(wordmark, "Brand", brand, UDim2.fromOffset(0, HEADER_HEIGHT), UDim2.fromOffset(34, 0), 19, FONT_BOLD)
    paintText(fullWord, "text")
    local animatedWord = frame(wordmark, "Letters", UDim2.new(1, -34, 1, 0), UDim2.fromOffset(34, 0))
    local letterX = 0
    for _, point in utf8.codes(brand) do
        local glyph = utf8.char(point)
        local advance = math.max(3, TextService:GetTextSize(glyph, 19, FONT_BOLD, Vector2.new(512, 44)).X)
        local rest = UDim2.new(0, letterX + advance / 2, 0.5, 0)
        local glyphFrame = frame(animatedWord, "Letter", UDim2.fromOffset(advance + 4, 24), rest)
        glyphFrame.AnchorPoint = Vector2.new(0.5, 0.5)
        local glyphLabel = label(glyphFrame, "Glyph", glyph, UDim2.fromScale(1, 1), UDim2.fromOffset(0, 0), 19, FONT_BOLD)
        glyphLabel.TextXAlignment = Enum.TextXAlignment.Center
        glyphLabel.TextTruncate = Enum.TextTruncate.None
        paintText(glyphLabel, "text")
        local scale = Instance.new("UIScale")
        scale.Parent = glyphFrame
        table.insert(letters, { frame = glyphFrame, scale = scale, rest = rest })
        letterX += advance
    end
    local title = label(drag, "Title", if titleText == brand then "" else titleText, UDim2.fromOffset(0, HEADER_HEIGHT), UDim2.fromOffset(0, 0), 12)
    paintText(title, "muted")

    local function reducedMotion(): boolean
        if typeof(motionPreference) == "boolean" then
            return motionPreference
        end
        return GuiService.ReducedMotionEnabled
    end

    local function cancelMotion(reset: boolean)
        for tween, connection in tweens do
            tweens[tween] = nil
            connection:Disconnect()
            tween:Cancel()
            tween:Destroy()
        end
        if reset then
            for _, letter in letters do
                letter.frame.Position = letter.rest
                letter.frame.Rotation = 0
                letter.scale.Scale = 1
            end
        end
    end

    local function tweenTo(object: Instance, info: TweenInfo, properties: { [string]: number | UDim2 }, after: (() -> ())?)
        local tween = TweenService:Create(object, info, properties)
        local connection = tween.Completed:Connect(function(playback)
            local registered = tweens[tween]
            if not registered then return end
            tweens[tween] = nil
            registered:Disconnect()
            tween:Destroy()
            if alive and playback == Enum.PlaybackState.Completed and after then
                after()
            end
        end)
        tweens[tween] = connection
        tween:Play()
    end

    local function playWordmark()
        if not alive or minimized or not cartoony or reducedMotion() then return end
        cancelMotion(true)
        for index, letter in letters do
            local tilt = if index % 2 == 0 then 14 else -14
            local leap = TweenInfo.new(0.15, Enum.EasingStyle.Quad, Enum.EasingDirection.Out, 0, false, math.min(0.18, (index - 1) * 0.025))
            local bounce = TweenInfo.new(0.25, Enum.EasingStyle.Back, Enum.EasingDirection.Out)
            tweenTo(letter.frame, leap, { Position = letter.rest + UDim2.fromOffset(0, -6), Rotation = tilt }, function()
                tweenTo(letter.frame, bounce, { Position = letter.rest, Rotation = 0 })
            end)
            tweenTo(letter.scale, leap, { Scale = 1.2 }, function()
                tweenTo(letter.scale, bounce, { Scale = 1 })
            end)
        end
    end

    local function iconButton(container: GuiObject, name: string, symbol: string, position: UDim2?): (TextButton, TextLabel)
        local control = button(container, name, UDim2.fromOffset(ACTION_SIZE, ACTION_SIZE), position)
        control.Selectable = true
        local glyph = label(control, "Icon", symbol, UDim2.fromScale(1, 1), UDim2.fromOffset(0, 0), 18, FONT_BOLD)
        glyph.TextXAlignment = Enum.TextXAlignment.Center
        local hovered = false
        local function paintIcon(colors: Palette)
            glyph.TextColor3 = if hovered then colors.accent else colors.muted
        end
        keep(control.MouseEnter:Connect(function()
            if not alive then return end
            hovered = true
            paintIcon(palette)
        end))
        keep(control.MouseLeave:Connect(function()
            if not alive then return end
            hovered = false
            paintIcon(palette)
        end))
        paint(paintIcon)
        return control, glyph
    end

    local themeButton, themeGlyph = iconButton(header, "ToggleTheme", "◐", UDim2.new(1, -44, 0, 4))
    local rail = frame(panel, "Sidebar", UDim2.new(0, 96, 1, -HEADER_HEIGHT), UDim2.fromOffset(0, HEADER_HEIGHT))
    rail.ClipsDescendants = true
    paintFill(rail, "rail")
    local nav = scroller(rail, "Tabs", UDim2.fromScale(1, 1), UDim2.fromOffset(0, 0))
    nav.ScrollBarThickness = 0
    stack(nav, 2)
    padding(nav, NAV_PADDING, 4, 6)
    local footer = frame(rail, "WindowActions", UDim2.new(1, 0, 0, 0))
    local sidebarButton, sidebarGlyph = iconButton(footer, "ToggleSidebar", "‹")
    local minimizeButton = iconButton(footer, "Minimize", "−")
    local closeButton = iconButton(footer, "Close", "×")
    local footerButtons = { sidebarButton, minimizeButton, closeButton }

    local content = frame(panel, "Content", UDim2.new(1, -96, 1, -HEADER_HEIGHT), UDim2.fromOffset(96, HEADER_HEIGHT))
    local empty = label(content, "Empty", "Add a tab to begin", UDim2.new(1, -28, 0, 36), UDim2.fromOffset(14, 5), 13)
    paintText(empty, "muted")

    local grip = frame(panel, "Resize", UDim2.fromOffset(28, 24), UDim2.new(1, -28, 1, -24))
    grip.Active = true
    grip.ZIndex = 2
    local gripLong = frame(grip, "LongStroke", UDim2.fromOffset(13, 1), UDim2.fromOffset(10, 13))
    gripLong.Rotation = -45
    paintFill(gripLong, "muted")
    local gripShort = frame(grip, "ShortStroke", UDim2.fromOffset(7, 1), UDim2.fromOffset(15, 16))
    gripShort.Rotation = -45
    paintFill(gripShort, "muted")

    local bubble = button(safe, "Reopen_" .. id, UDim2.fromOffset(BUBBLE_SIZE, BUBBLE_SIZE))
    bubble.Visible = false
    round(bubble, BUBBLE_SIZE / 2)
    showHover(bubble, "surface")
    makeMark(bubble, 25)

    local desiredSize = Vector2.new(width, height)
    local panelPosition: Vector2? = nil
    local bubblePosition: Vector2? = nil
    local actualSize = desiredSize
    local usedRail = 96
    local tabLabelVisibility: { (boolean) -> () } = {}

    local function clampPosition(position: Vector2, size: Vector2): Vector2
        local bounds = safe.AbsoluteSize
        local marginX = math.min(MARGIN, math.max(0, (bounds.X - size.X) / 2))
        local marginY = math.min(MARGIN, math.max(0, (bounds.Y - size.Y) / 2))
        return Vector2.new(
            math.floor(math.clamp(position.X, marginX, math.max(marginX, bounds.X - marginX - size.X)) + 0.5),
            math.floor(math.clamp(position.Y, marginY, math.max(marginY, bounds.Y - marginY - size.Y)) + 0.5)
        )
    end

    local function closeMenu()
        local current = menu
        if current == nil then return end
        menu = nil
        for _, connection in current.connections do
            connection:Disconnect()
        end
        local selectedObject = GuiService.SelectedObject
        if alive and current.anchor and selectedObject and selectedObject:IsDescendantOf(current.root) then
            GuiService.SelectedObject = current.anchor
        end
        current.root:Destroy()
    end

    local function endGesture(position: Vector2?)
        local current = gesture
        if current == nil then return end
        gesture = nil
        if current.cleanup then current.cleanup() end
        if alive and position and current.finish then current.finish(position) end
    end

    local function beginGesture(input: InputObject, move: (Vector2) -> (), finish: ((Vector2) -> ())?, cleanup: (() -> ())?): boolean
        if not alive or gesture then return false end
        local mouse = input.UserInputType == Enum.UserInputType.MouseButton1
        if not mouse and input.UserInputType ~= Enum.UserInputType.Touch then return false end
        local activeGesture: Gesture = { input = input, mouse = mouse, move = move, finish = finish, cleanup = cleanup }
        gesture = activeGesture
        return true
    end

    local function layout()
        if not alive then return end
        local bounds = safe.AbsoluteSize
        local maxWidth = math.max(1, bounds.X - 2 * MARGIN)
        local maxHeight = math.max(1, bounds.Y - 2 * MARGIN)
        actualSize = Vector2.new(
            math.floor(math.clamp(desiredSize.X, math.min(MIN_WIDTH, maxWidth), maxWidth)),
            math.floor(math.clamp(desiredSize.Y, math.min(MIN_HEIGHT, maxHeight), maxHeight))
        )
        local at = clampPosition(panelPosition or ((bounds - actualSize) / 2), actualSize)
        if bounds.X > 2 * MARGIN and bounds.Y > 2 * MARGIN then
            panelPosition = at
        end
        panel.Position = UDim2.fromOffset(at.X, at.Y)
        panel.Size = UDim2.fromOffset(actualSize.X, actualSize.Y)
        panel.Visible = not minimized and bounds.X > 0 and bounds.Y > 0
        local autoFold = actualSize.X < 286
        local folded = collapsed or autoFold
        usedRail = if folded then 48 elseif actualSize.X < 480 then 88 else 96
        local railHeight = math.max(0, actualSize.Y - HEADER_HEIGHT)
        local actionSize = if UserInputService.TouchEnabled then TOUCH_ACTION_SIZE else ACTION_SIZE
        local navReserve = math.min(42, math.floor(railHeight / 4))
        local actionHeight = math.max(0, math.min(actionSize, math.floor((railHeight - navReserve - FOOTER_PADDING) / #footerButtons)))
        local footerHeight = math.min(railHeight, actionHeight * #footerButtons + FOOTER_PADDING)
        rail.Size = UDim2.fromOffset(usedRail, railHeight)
        nav.Size = UDim2.new(1, 0, 1, -footerHeight)
        footer.Size = UDim2.new(1, 0, 0, footerHeight)
        footer.Position = UDim2.new(0, 0, 1, -footerHeight)
        for index, control in footerButtons do
            control.Size = UDim2.fromOffset(actionSize, actionHeight)
            control.Position = UDim2.fromOffset(NAV_ICON_CENTER - actionSize / 2, (index - 1) * actionHeight)
        end
        content.Position = UDim2.fromOffset(usedRail, HEADER_HEIGHT)
        content.Size = UDim2.new(1, -usedRail, 1, -HEADER_HEIGHT)
        sidebarGlyph.Text = if folded then "›" else "‹"
        sidebarGlyph.TextTransparency = if autoFold then 0.45 else 0
        sidebarButton.Active = not autoFold
        sidebarButton.Selectable = not autoFold
        grip.Visible = UserInputService.MouseEnabled and actualSize.X >= MIN_WIDTH and actualSize.Y >= MIN_HEIGHT
        for _, refresh in tabLabelVisibility do
            refresh(folded)
        end
        local availableBrand = math.max(0, actualSize.X - 56)
        local brandWidth = math.min(availableBrand, letterX + 38)
        wordmark.Size = UDim2.fromOffset(brandWidth, HEADER_HEIGHT)
        fullWord.Size = UDim2.fromOffset(math.max(0, brandWidth - 34), HEADER_HEIGHT)
        local canAnimate = brandWidth >= letterX + 38
        if cartoony and not canAnimate then cancelMotion(true) end
        cartoony = canAnimate
        fullWord.Visible = not canAnimate
        animatedWord.Visible = canAnimate
        local titleX = brandWidth + 10
        title.Position = UDim2.fromOffset(titleX, 0)
        title.Size = UDim2.new(1, -titleX, 1, 0)
        local bubbleSize = math.max(1, math.min(BUBBLE_SIZE, bounds.X, bounds.Y))
        local bubbleExtent = Vector2.new(bubbleSize, bubbleSize)
        local bubbleAt = clampPosition(bubblePosition or at, bubbleExtent)
        if minimized then bubblePosition = bubbleAt end
        bubble.Size = UDim2.fromOffset(bubbleSize, bubbleSize)
        bubble.Position = UDim2.fromOffset(bubbleAt.X, bubbleAt.Y)
        bubble.Visible = minimized and bounds.X > 0 and bounds.Y > 0
    end

    local function setTheme(nextTheme: Theme)
        checkAlive()
        assert(validTheme(nextTheme), "Theme must be dark or light")
        if nextTheme == theme then return end
        closeMenu()
        theme = nextTheme
        palette = palettes[theme]
        for _, repaint in paints do repaint(palette) end
        themeGlyph.Text = if theme == "dark" then "◐" else "☼"
    end

    local function setMinimized(nextMinimized: boolean)
        checkAlive()
        assert(typeof(nextMinimized) == "boolean", "minimized must be a boolean")
        if nextMinimized == minimized then return end
        closeMenu()
        endGesture(nil)
        cancelMotion(true)
        if nextMinimized then
            bubblePosition = panelPosition
        else
            panelPosition = bubblePosition or panelPosition
        end
        minimized = nextMinimized
        layout()
        if nextMinimized then releaseTextBox(panel) end
    end

    local function setSidebarCollapsed(nextCollapsed: boolean)
        checkAlive()
        assert(typeof(nextCollapsed) == "boolean", "collapsed must be a boolean")
        if collapsed == nextCollapsed then return end
        closeMenu()
        endGesture(nil)
        collapsed = nextCollapsed
        layout()
    end

    local function selectTab(tabId: string)
        checkAlive()
        local nextTab = tabs[tabId]
        assert(nextTab ~= nil, "Unknown tab id: " .. tostring(tabId))
        if selected == tabId then return end
        closeMenu()
        endGesture(nil)
        local previous = if selected then tabs[selected] else nil
        selected = tabId
        if previous then
            previous.page.Visible = false
            previous.highlight(false)
        end
        empty.Visible = false
        nextTab.page.Visible = true
        nextTab.highlight(true)
        if previous then releaseTextBox(previous.page) end
    end

    local function deliver(callback: () -> ())
        deliveryCount += 1
        deliveries[deliveryCount] = callback
        if delivering then return end
        delivering = true
        local index = 1
        while alive and index <= deliveryCount do
            local current = deliveries[index]
            deliveries[index] = nil
            current()
            index += 1
        end
        deliveryCount = 0
        delivering = false
    end

    local function sendChange(controlId: string, control: Control, value: Value)
        local subscribers = table.clone(changeListeners)
        local event: ChangeEvent = { type = "change", id = controlId, value = value }
        table.freeze(event)
        deliver(function()
            if control.onChange then invoke(control.onChange, value) end
            for key, listener in subscribers do
                if not alive then break end
                if changeListeners[key] == listener then invoke(listener, event) end
            end
        end)
    end

    local function sendClick(controlId: string, onClick: (() -> ())?)
        local subscribers = table.clone(clickListeners)
        local event: ClickEvent = { type = "click", id = controlId }
        table.freeze(event)
        deliver(function()
            if onClick then invoke(onClick) end
            for key, listener in subscribers do
                if not alive then break end
                if clickListeners[key] == listener then invoke(listener, event) end
            end
        end)
    end

    local function setValue(controlId: string, value: Value, emit: boolean)
        local control = controls[controlId]
        assert(control ~= nil, "Unknown or valueless control id: " .. tostring(controlId))
        local normalized = control.normalize(value)
        if normalized == control.value then return end
        control.value = normalized
        control.render(normalized)
        if emit and alive then sendChange(controlId, control, normalized) end
    end

    local function colorLabel(object: TextLabel, token: ThemeToken)
        object.TextColor3 = palette[token]
    end

    local function openMenu(anchor: GuiButton, page: ScrollingFrame, choices: { SelectOption }, controlId: string)
        if menu then
            closeMenu()
            return
        end
        endGesture(nil)
        local viewport = safe.AbsoluteSize
        local localAnchor = anchor.AbsolutePosition - safe.AbsolutePosition
        local menuWidth = math.min(viewport.X, math.max(132, anchor.AbsoluteSize.X))
        local below = viewport.Y - localAnchor.Y - anchor.AbsoluteSize.Y - 4
        local above = localAnchor.Y - 4
        local wanted = math.min(#choices * 36 + 8, 188)
        local placeBelow = below >= wanted or below >= above
        local menuHeight = math.max(1, math.min(wanted, if placeBelow then below else above))
        local origin = if placeBelow then localAnchor.Y + anchor.AbsoluteSize.Y + 4 else localAnchor.Y - menuHeight - 4
        local at = clampPosition(Vector2.new(localAnchor.X + anchor.AbsoluteSize.X - menuWidth, origin), Vector2.new(menuWidth, menuHeight))
        local layer = frame(safe, "ChoiceLayer", UDim2.fromScale(1, 1))
        layer.ZIndex = 10
        local shield = button(layer, "Dismiss", UDim2.fromScale(1, 1))
        shield.Selectable = false
        local box = frame(layer, "Choices", UDim2.fromOffset(menuWidth, menuHeight), UDim2.fromOffset(at.X, at.Y))
        box.Active = true
        box.ZIndex = 2
        box.BackgroundTransparency = 0
        box.BackgroundColor3 = palette.surface
        round(box, 8)
        local scrolling = scroller(box, "Options", UDim2.fromScale(1, 1), UDim2.fromOffset(0, 0))
        scrolling.ScrollBarImageColor3 = palette.line
        padding(scrolling, 4, 4, 4)
        stack(scrolling, 0)
        local previousSelection = GuiService.SelectedObject
        local current: ChoiceMenu = { root = layer, connections = {}, anchor = if previousSelection == anchor then anchor else nil }
        menu = current
        local selectedOption: GuiObject? = nil
        local function dismissCurrent()
            if menu == current then closeMenu() end
        end
        table.insert(current.connections, shield.Activated:Connect(dismissCurrent))
        table.insert(current.connections, page:GetPropertyChangedSignal("CanvasPosition"):Connect(dismissCurrent))
        for index, choice in choices do
            local option = button(scrolling, "Option_" .. index, UDim2.new(1, 0, 0, 36))
            option.LayoutOrder = index
            round(option, 5)
            local contentLabel = label(option, "Label", choice.label, UDim2.new(1, -21, 1, 0), UDim2.fromOffset(8, 0), 12)
            local isSelected = controls[controlId].value == choice.value
            local idleTransparency = if isSelected then 0 else 1
            option.BackgroundTransparency = idleTransparency
            option.BackgroundColor3 = palette.hover
            colorLabel(contentLabel, if isSelected then "text" else "muted")
            if isSelected then selectedOption = option end
            table.insert(current.connections, option.MouseEnter:Connect(function()
                if menu ~= current then return end
                option.BackgroundTransparency = 0
                option.BackgroundColor3 = palette.hover:Lerp(palette.accent, 0.05)
            end))
            table.insert(current.connections, option.MouseLeave:Connect(function()
                if menu ~= current then return end
                option.BackgroundTransparency = idleTransparency
                option.BackgroundColor3 = palette.hover
            end))
            table.insert(current.connections, option.Activated:Connect(function()
                if not alive or menu ~= current then return end
                closeMenu()
                setValue(controlId, choice.value, true)
            end))
        end
        if previousSelection == anchor and selectedOption then
            GuiService.SelectedObject = selectedOption
        end
    end

    local function destroy(removeScreen: boolean)
        if not alive then return end
        alive = false
        gesture = nil
        for _, connection in connections do connection:Disconnect() end
        table.clear(connections)
        closeMenu()
        cancelMotion(false)
        table.clear(paints)
        table.clear(tabLabelVisibility)
        table.clear(letters)
        table.clear(controls)
        table.clear(controlIds)
        table.clear(tabs)
        table.clear(changeListeners)
        table.clear(clickListeners)
        table.clear(deliveries)
        deliveryCount = 0
        if removeScreen then screen:Destroy() end
    end

    local function validateControl(options: ControlOptions)
        checkAlive()
        assert(validId(options.id), "Invalid control id")
        assert(not controlIds[options.id], "Duplicate control id: " .. options.id)
        checkedText(options.label, "Control label")
        if options.description ~= nil then checkedText(options.description, "Control description") end
    end

    local function normalizedText(value: Value): string
        assert(typeof(value) == "string", "Control value must be text")
        return checkedText(value, "Control value")
    end

    local function createGroup(page: ScrollingFrame, options: GroupOptions, order: number): Group
        local container = frame(page, "Group_" .. options.id, UDim2.new(1, 0, 0, 26))
        container.LayoutOrder = order
        local heading = label(container, "Heading", options.label, UDim2.new(1, -8, 0, 26), UDim2.fromOffset(4, 0), 14, FONT_BOLD)
        paintText(heading, "text")
        local runningY = 26

        local function row(spec: ControlOptions, rowHeight: number): Frame
            controlIds[spec.id] = true
            local item = frame(container, "Control_" .. spec.id, UDim2.new(1, 0, 0, rowHeight), UDim2.fromOffset(0, runningY))
            runningY += rowHeight
            container.Size = UDim2.new(1, 0, 0, runningY)
            return item
        end

        local function rowCopy(item: GuiObject, spec: ControlOptions, widthScale: number, offset: number, isUpper: boolean?, buttonLabel: boolean?)
            local description = spec.description
            local useDescription = description ~= nil and description ~= ""
            local titleHeight = if useDescription or isUpper then 19 else 44
            local start = if useDescription or isUpper then 4 else 0
            local rowLabel = label(item, "Label", spec.label, UDim2.new(widthScale, offset, 0, titleHeight), UDim2.fromOffset(5, start), 13, if buttonLabel then FONT_BOLD else FONT)
            paintText(rowLabel, "text")
            if description and useDescription then
                local caption = label(item, "Description", description, UDim2.new(widthScale, offset, 0, 16), UDim2.fromOffset(5, 22), 11)
                paintText(caption, "muted")
            end
        end

        local function fieldButton(item: GuiObject, name: string): TextButton
            local target = button(item, name, UDim2.new(0.43, -5, 0, 36), UDim2.new(0.57, 0, 0, 4))
            round(target, 6)
            showHover(target, "surface")
            return target
        end

        local function addToggle(_: Group, spec: ToggleOptions)
            validateControl(spec)
            assert(spec.onChange == nil or typeof(spec.onChange) == "function", "onChange must be a function")
            local initial = optionalBoolean(spec.value, false, "Toggle value")
            local item = row(spec, 44)
            rowCopy(item, spec, 1, -60)
            local target = button(item, "Toggle", UDim2.fromOffset(44, 44), UDim2.new(1, -46, 0, 0))
            round(target, 6)
            showHover(target)
            local pill = frame(target, "Track", UDim2.fromOffset(34, 20), UDim2.fromOffset(5, 12))
            pill.BackgroundTransparency = 0
            round(pill, 10)
            local thumb = frame(pill, "Thumb", UDim2.fromOffset(14, 14))
            thumb.BackgroundTransparency = 0
            round(thumb, 7)
            local function render(value: Value)
                pill.BackgroundColor3 = if value == true then palette.switchOn else palette.switchOff
                thumb.BackgroundColor3 = if value == true then palette.thumbOn else palette.thumbOff
                thumb.Position = UDim2.fromOffset(if value == true then 17 else 3, 3)
            end
            local change = spec.onChange
            controls[spec.id] = {
                value = initial,
                normalize = function(value)
                    assert(typeof(value) == "boolean", "Toggle value must be a boolean")
                    return value
                end,
                render = render,
                onChange = if change then function(value) change(value == true) end else nil,
            }
            local controlId = spec.id
            paint(function()
                render(controls[controlId].value)
            end)
            keep(target.Activated:Connect(function()
                if alive then setValue(controlId, not controls[controlId].value, true) end
            end))
        end

        local function addSlider(_: Group, spec: SliderOptions)
            validateControl(spec)
            assert(spec.onChange == nil or typeof(spec.onChange) == "function", "onChange must be a function")
            local minimum = optionalNumber(spec.min, 0, "Slider min")
            local maximum = optionalNumber(spec.max, 100, "Slider max")
            local step = optionalNumber(spec.step, 1, "Slider step")
            local span = maximum - minimum
            assert(maximum > minimum and step > 0 and finite(span / step)
                and minimum + step > minimum and maximum - step < maximum, "Invalid slider min, max, or step")
            local function normalize(value: Value): number
                assert(typeof(value) == "number" and finite(value) and value >= minimum and value <= maximum, "Slider value is outside its finite range")
                if value == maximum or value == minimum then return value end
                return math.clamp(minimum + math.round((value - minimum) / step) * step, minimum, maximum)
            end
            local initial = normalize(optionalNumber(spec.value, minimum, "Slider value"))
            local hasDescription = spec.description ~= nil and spec.description ~= ""
            local item = row(spec, if hasDescription then 64 else 50)
            rowCopy(item, spec, 1, -86, true)
            local readout = label(item, "Value", formatValue(initial), UDim2.fromOffset(72, 19), UDim2.new(1, -77, 0, 4), 11, FONT_MONO)
            readout.TextXAlignment = Enum.TextXAlignment.Right
            paintText(readout, "muted")
            local target = button(item, "Slider", UDim2.new(1, -10, 0, 25), UDim2.new(0, 5, 1, -26))
            local track = frame(target, "Track", UDim2.new(1, -8, 0, 4), UDim2.new(0, 4, 0.5, -2))
            round(track, 2)
            paintFill(track, "switchOff")
            local fill = frame(track, "Fill", UDim2.fromScale(0, 1))
            round(fill, 2)
            paintFill(fill, "accent")
            local thumb = frame(track, "Thumb", UDim2.fromOffset(12, 12))
            thumb.AnchorPoint = Vector2.new(0.5, 0.5)
            round(thumb, 6)
            paintFill(thumb, "accent")
            local function render(value: Value)
                local ratio = ((value :: number) - minimum) / span
                fill.Size = UDim2.fromScale(ratio, 1)
                thumb.Position = UDim2.fromScale(ratio, 0.5)
                readout.Text = formatValue(value)
            end
            local change = spec.onChange
            local controlId = spec.id
            controls[controlId] = {
                value = initial,
                normalize = normalize,
                render = render,
                onChange = if change then function(value) change(value :: number) end else nil,
            }
            render(initial)
            keep(target.InputBegan:Connect(function(input)
                if input.UserInputType == Enum.UserInputType.Keyboard or input.UserInputType == Enum.UserInputType.Gamepad1 then
                    if not alive or GuiService.SelectedObject ~= target then return end
                    local key = input.KeyCode
                    if key == Enum.KeyCode.Left or key == Enum.KeyCode.DPadLeft or key == Enum.KeyCode.Right or key == Enum.KeyCode.DPadRight then
                        local direction = if key == Enum.KeyCode.Left or key == Enum.KeyCode.DPadLeft then -1 else 1
                        local value = controls[controlId].value :: number
                        local nextValue = if value == maximum and direction < 0
                            then minimum + (math.ceil(span / step) - 1) * step else value + direction * step
                        setValue(controlId, math.clamp(nextValue, minimum, maximum), true)
                    end
                    return
                end
                local function update(position: Vector2)
                    local ratio = math.clamp((position.X - track.AbsolutePosition.X) / math.max(1, track.AbsoluteSize.X), 0, 1)
                    local value = if ratio == 1 then maximum else math.clamp(minimum + ratio * span, minimum, maximum)
                    setValue(controlId, value, true)
                end
                local wasScrolling = page.ScrollingEnabled
                if beginGesture(input, update, update, function() page.ScrollingEnabled = wasScrolling end) then
                    page.ScrollingEnabled = false
                    update(pointer(input))
                end
            end))
        end

        local function addSelect(_: Group, spec: SelectOptions)
            validateControl(spec)
            assert(spec.onChange == nil or typeof(spec.onChange) == "function", "onChange must be a function")
            assert(typeof(spec.options) == "table" and #spec.options >= 1 and #spec.options <= 256, "Select requires 1 to 256 options")
            local choices: { SelectOption } = {}
            local byValue: { [string]: string } = {}
            for index = 1, #spec.options do
                local choice = spec.options[index]
                assert(typeof(choice) == "table", "Select options must be contiguous records")
                local value = checkedText(choice.value, "Select option value")
                local optionLabel = checkedText(choice.label, "Select option label")
                assert(byValue[value] == nil, "Duplicate select option value")
                byValue[value] = optionLabel
                table.insert(choices, { value = value, label = optionLabel })
            end
            local function normalize(value: Value): string
                assert(typeof(value) == "string" and byValue[value] ~= nil, "Unknown select option value")
                return value
            end
            local initial = normalize(if spec.value == nil then choices[1].value else spec.value)
            local item = row(spec, 44)
            rowCopy(item, spec, 0.57, -12)
            local target = fieldButton(item, "Select")
            local current = label(target, "Value", byValue[initial], UDim2.new(1, -32, 1, 0), UDim2.fromOffset(8, 0), 12)
            paintText(current, "text")
            local arrow = label(target, "Arrow", "›", UDim2.fromOffset(14, 14), UDim2.new(1, -20, 0.5, -7), 16)
            arrow.TextXAlignment = Enum.TextXAlignment.Center
            arrow.Rotation = 90
            paintText(arrow, "muted")
            local change = spec.onChange
            local controlId = spec.id
            controls[controlId] = {
                value = initial,
                normalize = normalize,
                render = function(value) current.Text = byValue[value :: string] end,
                onChange = if change then function(value) change(value :: string) end else nil,
            }
            keep(target.Activated:Connect(function()
                if alive then openMenu(target, page, choices, controlId) end
            end))
        end

        local function addInput(_: Group, spec: InputOptions)
            validateControl(spec)
            assert(spec.onChange == nil or typeof(spec.onChange) == "function", "onChange must be a function")
            local initial = normalizedText(if spec.value == nil then "" else spec.value)
            local placeholder = checkedText(if spec.placeholder == nil then "" else spec.placeholder, "Input placeholder")
            local item = row(spec, 44)
            rowCopy(item, spec, 0.57, -12)
            local input = Instance.new("TextBox")
            input.Name = "Input"
            input.BorderSizePixel = 0
            input.ClearTextOnFocus = false
            input.RichText = false
            input.MultiLine = false
            input.Font = FONT
            input.Text = initial
            input.TextSize = 12
            input.PlaceholderText = placeholder
            input.TextXAlignment = Enum.TextXAlignment.Left
            input.Size = UDim2.new(0.43, -5, 0, 36)
            input.Position = UDim2.new(0.57, 0, 0, 4)
            input.Parent = item
            round(input, 6)
            padding(input, 8, 0, 0)
            local function paintField(colors: Palette)
                input.BackgroundColor3 = if input:IsFocused() then colors.surface:Lerp(colors.accent, 0.19) else colors.surface
                input.TextColor3 = colors.text
                input.PlaceholderColor3 = colors.muted
            end
            paint(paintField)
            local change = spec.onChange
            local controlId = spec.id
            controls[controlId] = {
                value = initial,
                normalize = normalizedText,
                render = function(value)
                    if input.Text ~= value then input.Text = value :: string end
                end,
                onChange = if change then function(value) change(value :: string) end else nil,
            }
            keep(input.Focused:Connect(function()
                if alive then paintField(palette) end
            end))
            keep(input.FocusLost:Connect(function()
                if not alive then return end
                paintField(palette)
                setValue(controlId, input.Text, true)
            end))
        end

        local function addButton(_: Group, spec: ButtonOptions)
            validateControl(spec)
            local callback = spec.onClick
            assert(callback == nil or typeof(callback) == "function", "onClick must be a function")
            local item = row(spec, 46)
            local target = button(item, "Action", UDim2.new(1, 0, 0, 44), UDim2.fromOffset(0, 1))
            round(target, 7)
            showHover(target, "surface")
            rowCopy(target, spec, 1, -40, false, true)
            local arrow = label(target, "Arrow", "›", UDim2.fromOffset(22, 44), UDim2.new(1, -26, 0, 0), 17)
            arrow.TextXAlignment = Enum.TextXAlignment.Center
            paintText(arrow, "muted")
            local controlId = spec.id
            keep(target.Activated:Connect(function()
                if alive then sendClick(controlId, callback) end
            end))
        end

        local function addLabel(_: Group, spec: LabelOptions)
            validateControl(spec)
            local initial = normalizedText(if spec.value == nil then "" else spec.value)
            local item = row(spec, 44)
            rowCopy(item, spec, 0.57, -12)
            local valueLabel = label(item, "Value", initial, UDim2.new(0.43, -5, 1, 0), UDim2.fromScale(0.57, 0), 11, FONT_MONO)
            valueLabel.TextXAlignment = Enum.TextXAlignment.Right
            paintText(valueLabel, "muted")
            controls[spec.id] = { value = initial, normalize = normalizedText, render = function(value) valueLabel.Text = value :: string end }
        end

        return {
            AddToggle = addToggle,
            AddSlider = addSlider,
            AddSelect = addSelect,
            AddInput = addInput,
            AddButton = addButton,
            AddLabel = addLabel,
        }
    end

    local tabCount = 0
    local function addTab(_: Window, spec: TabOptions): Tab
        checkAlive()
        assert(validId(spec.id), "Invalid tab id")
        assert(tabs[spec.id] == nil, "Duplicate tab id: " .. spec.id)
        local tabId = spec.id
        local tabLabel = checkedText(spec.label, "Tab label")
        local iconKey = if spec.icon ~= nil then checkedText(spec.icon, "Tab icon") else ""
        local firstGlyph = utf8.offset(tabLabel, 2)
        local tabIcon = NAV_ICONS[iconKey] or (if firstGlyph then tabLabel:sub(1, firstGlyph - 1) else tabLabel)
        if tabIcon == "" then tabIcon = "·" end
        tabCount += 1
        local target = button(nav, "Tab_" .. tabId, UDim2.new(1, 0, 0, 37))
        target.LayoutOrder = tabCount
        round(target, 7)
        local active = false
        local hovered = false
        local iconLabel = label(target, "Icon", tabIcon, UDim2.fromOffset(24, 37), UDim2.fromOffset(NAV_ICON_CENTER - NAV_PADDING - 12, 0), 14, FONT_BOLD)
        iconLabel.TextXAlignment = Enum.TextXAlignment.Center
        local nameLabel = label(target, "Label", tabLabel, UDim2.new(1, -33, 1, 0), UDim2.fromOffset(31, 0), 12)
        local function paintTab(colors: Palette)
            iconLabel.TextColor3 = if active or hovered then colors.accent else colors.muted
            nameLabel.TextColor3 = if active or hovered then colors.text else colors.muted
            iconLabel.TextStrokeColor3 = colors.accent
            nameLabel.TextStrokeColor3 = colors.text
            iconLabel.TextStrokeTransparency = if active then 0.98 else 1
            nameLabel.TextStrokeTransparency = if active then 0.99 else 1
            nameLabel.Font = if active then FONT_BOLD else FONT
        end
        local function highlight(pressed: boolean)
            active = pressed
            paintTab(palette)
        end
        keep(target.MouseEnter:Connect(function()
            if not alive then return end
            hovered = true
            paintTab(palette)
        end))
        keep(target.MouseLeave:Connect(function()
            if not alive then return end
            hovered = false
            paintTab(palette)
        end))
        paint(paintTab)
        local function tabLayout(folded: boolean)
            nameLabel.Visible = not folded
        end
        table.insert(tabLabelVisibility, tabLayout)
        tabLayout(usedRail == 48)

        local page = scroller(content, "Page_" .. tabId, UDim2.fromScale(1, 1), UDim2.fromOffset(0, 0))
        page.Visible = false
        paint(function(colors) page.ScrollBarImageColor3 = colors.line end)
        padding(page, 13, 4, 28)
        stack(page, 14)
        tabs[tabId] = { page = page, highlight = highlight }
        keep(target.Activated:Connect(function()
            if alive then selectTab(tabId) end
        end))
        if selected == nil then selectTab(tabId) end

        local groups: { [string]: boolean } = {}
        local groupCount = 0
        return {
            AddGroup = function(_: Tab, group: GroupOptions): Group
                checkAlive()
                assert(validId(group.id), "Invalid group id")
                assert(not groups[group.id], "Duplicate group id: " .. group.id)
                checkedText(group.label, "Group label")
                groups[group.id] = true
                groupCount += 1
                return createGroup(page, group, groupCount)
            end,
        }
    end

    local window: Window = {
        AddTab = addTab,
        SelectTab = function(_, tabId) selectTab(tabId) end,
        SetTheme = function(_, nextTheme) setTheme(nextTheme) end,
        SetMinimized = function(_, nextMinimized) setMinimized(nextMinimized) end,
        SetSidebarCollapsed = function(_, nextCollapsed) setSidebarCollapsed(nextCollapsed) end,
        SetValue = function(_, controlId, value, setOptions)
            checkAlive()
            assert(setOptions == nil or typeof(setOptions) == "table", "Set options must be a table")
            local emit = optionalBoolean(if setOptions then setOptions.emit else nil, false, "emit")
            setValue(controlId, value, emit)
        end,
        GetValue = function(_, controlId)
            checkAlive()
            local control = controls[controlId]
            assert(control ~= nil, "Unknown or valueless control id: " .. tostring(controlId))
            return control.value
        end,
        Snapshot = function(_)
            checkAlive()
            local values: { [string]: Value } = {}
            for controlId, control in controls do values[controlId] = control.value end
            return { version = 1, theme = theme, selectedTab = selected, values = values }
        end,
        Restore = function(_, snapshot)
            checkAlive()
            assert(typeof(snapshot) == "table" and snapshot.version == 1, "Invalid snapshot version")
            assert(validTheme(snapshot.theme) and typeof(snapshot.values) == "table", "Invalid snapshot theme or values")
            assert(snapshot.selectedTab == nil or validId(snapshot.selectedTab), "Invalid snapshot tab")
            local pending: { [string]: Value } = {}
            for controlId, value in snapshot.values do
                assert(validId(controlId), "Invalid snapshot control id")
                assert(typeof(value) == "boolean" or (typeof(value) == "number" and finite(value))
                    or (typeof(value) == "string" and utf8.len(value) ~= nil), "Invalid snapshot scalar value")
                local control = controls[controlId]
                if control then pending[controlId] = control.normalize(value) end
            end
            setTheme(snapshot.theme)
            for controlId, control in controls do
                local value = pending[controlId]
                if value ~= nil then control.value = value end
                -- Discard an uncommitted text draft before Restore can change its tab.
                control.render(control.value)
            end
            if snapshot.selectedTab and tabs[snapshot.selectedTab] then selectTab(snapshot.selectedTab) end
        end,
        OnChange = function(_, listener)
            checkAlive()
            assert(typeof(listener) == "function", "Change listener must be a function")
            listenerCount += 1
            local key = listenerCount
            changeListeners[key] = listener
            return function() changeListeners[key] = nil end
        end,
        OnClick = function(_, listener)
            checkAlive()
            assert(typeof(listener) == "function", "Click listener must be a function")
            listenerCount += 1
            local key = listenerCount
            clickListeners[key] = listener
            return function() clickListeners[key] = nil end
        end,
        Destroy = function(_) destroy(true) end,
    }

    keep(sidebarButton.Activated:Connect(function()
        if alive then setSidebarCollapsed(not collapsed) end
    end))
    keep(themeButton.Activated:Connect(function()
        if alive then setTheme(if theme == "dark" then "light" else "dark") end
    end))
    keep(minimizeButton.Activated:Connect(function()
        if alive then setMinimized(true) end
    end))
    local closing = false
    keep(closeButton.Activated:Connect(function()
        if not alive or closing then return end
        closing = true
        if onClose then invoke(onClose) end
        window:Destroy()
    end))
    keep(drag.InputBegan:Connect(function(input)
        local start = pointer(input)
        local origin = panelPosition or panel.AbsolutePosition - safe.AbsolutePosition
        beginGesture(input, function(position)
            panelPosition = origin + (position - start)
            layout()
        end, function(position)
            if (position - start).Magnitude < 4 and start.X < wordmark.AbsolutePosition.X + wordmark.AbsoluteSize.X then
                playWordmark()
            end
        end)
    end))
    keep(wordmark.MouseEnter:Connect(playWordmark))
    keep(grip.InputBegan:Connect(function(input)
        if input.UserInputType ~= Enum.UserInputType.MouseButton1 then return end
        local start = pointer(input)
        local origin = actualSize
        beginGesture(input, function(position)
            local bounds = safe.AbsoluteSize
            local at = panelPosition or Vector2.zero
            local maxWidth = math.max(MIN_WIDTH, bounds.X - at.X - MARGIN)
            local maxHeight = math.max(MIN_HEIGHT, bounds.Y - at.Y - MARGIN)
            desiredSize = Vector2.new(
                math.clamp(origin.X + position.X - start.X, MIN_WIDTH, maxWidth),
                math.clamp(origin.Y + position.Y - start.Y, MIN_HEIGHT, maxHeight)
            )
            layout()
        end)
    end))
    keep(bubble.InputBegan:Connect(function(input)
        local start = pointer(input)
        local origin = bubblePosition or bubble.AbsolutePosition - safe.AbsolutePosition
        local moved = false
        beginGesture(input, function(position)
            local delta = position - start
            moved = moved or delta.Magnitude >= 5
            if moved then
                bubblePosition = origin + delta
                layout()
            end
        end, function(position)
            if not moved and (position - start).Magnitude < 5 then setMinimized(false) end
        end)
    end))
    keep(bubble.Activated:Connect(function(input)
        if alive and minimized and input.UserInputType ~= Enum.UserInputType.Touch and input.UserInputType ~= Enum.UserInputType.MouseButton1 then
            setMinimized(false)
        end
    end))

    keep(UserInputService.InputChanged:Connect(function(input: InputObject)
        if not alive then return end
        local current = gesture
        if current and ((current.mouse and input.UserInputType == Enum.UserInputType.MouseMovement) or (not current.mouse and input == current.input)) then
            if input.UserInputState == Enum.UserInputState.Cancel then
                endGesture(nil)
            else
                current.move(pointer(input))
            end
        end
    end))
    keep(UserInputService.InputEnded:Connect(function(input: InputObject)
        if not alive then return end
        local current = gesture
        if current and (input == current.input or (current.mouse and input.UserInputType == Enum.UserInputType.MouseButton1)) then
            endGesture(if input.UserInputState == Enum.UserInputState.Cancel then nil else pointer(input))
        end
    end))
    keep(UserInputService.InputBegan:Connect(function(input)
        if alive and menu and (input.KeyCode == Enum.KeyCode.Escape or input.KeyCode == Enum.KeyCode.ButtonB) then closeMenu() end
    end))
    keep(UserInputService.WindowFocusReleased:Connect(function()
        if not alive then return end
        endGesture(nil)
        closeMenu()
    end))
    keep(UserInputService:GetPropertyChangedSignal("MouseEnabled"):Connect(layout))
    keep(UserInputService:GetPropertyChangedSignal("TouchEnabled"):Connect(layout))
    keep(GuiService:GetPropertyChangedSignal("ReducedMotionEnabled"):Connect(function()
        if alive and reducedMotion() then cancelMotion(true) end
    end))
    keep(safe:GetPropertyChangedSignal("AbsoluteSize"):Connect(function()
        if not alive then return end
        closeMenu()
        endGesture(nil)
        layout()
    end))
    keep(screen.Destroying:Connect(function() destroy(false) end))
    screen.Parent = parent
    keep(screen.AncestryChanged:Connect(function()
        if screen.Parent ~= parent then destroy(true) end
    end))
    themeGlyph.Text = if theme == "dark" then "◐" else "☼"
    layout()
    return window
end

return table.freeze(VineUI)
