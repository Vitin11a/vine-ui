--!strict

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local VineUI = require(ReplicatedStorage.VineUI)

local window = VineUI.CreateWindow({
    id = "vine-demo",
    title = "Tool Settings",
    theme = "dark",
    width = 514,
    height = 340,
    reducedMotion = "system",
})

local tools = window:AddTab({ id = "tools", label = "Tools", icon = "settings" })
local general = tools:AddGroup({ id = "general", label = "General" })
general:AddToggle({ id = "enabled", label = "Enabled", description = "Include this tool in the preview", value = false })
general:AddSlider({ id = "speed", label = "Speed", min = 0, max = 10, step = 1, value = 5 })
general:AddSelect({
    id = "mode",
    label = "Mode",
    options = {
        { value = "standard", label = "Standard" },
        { value = "compact", label = "Compact" },
        { value = "extended", label = "Extended" },
    },
    value = "standard",
})
general:AddInput({ id = "name", label = "Name", placeholder = "Example", value = "" })
general:AddButton({
    id = "apply",
    label = "Apply",
    onClick = function()
        local name = window:GetValue("name")
        local active = if window:GetValue("enabled") then "On" else "Off"
        window:SetValue("status", string.format("%s · %s · %s", active, tostring(window:GetValue("speed")), tostring(window:GetValue("mode"))))
        print("Vine settings applied for " .. (if name == "" then "Example" else tostring(name)))
    end,
})
general:AddLabel({ id = "status", label = "Status", value = "Ready" })

local preferences = window:AddTab({ id = "preferences", label = "Session", icon = "layers" })
local state = preferences:AddGroup({ id = "state", label = "Session State" })
local saved: VineUI.Snapshot? = nil
state:AddButton({
    id = "save",
    label = "Save snapshot",
    description = "Keep the current values for this session",
    onClick = function()
        saved = window:Snapshot()
        window:SetValue("session-status", "Snapshot saved")
    end,
})
state:AddButton({
    id = "restore",
    label = "Restore snapshot",
    onClick = function()
        if saved then
            window:Restore(saved)
            window:SetValue("session-status", "Snapshot restored")
        else
            window:SetValue("session-status", "Save one first")
        end
    end,
})
state:AddLabel({ id = "session-status", label = "Snapshot", value = "None" })

script.Destroying:Connect(function()
    window:Destroy()
end)
