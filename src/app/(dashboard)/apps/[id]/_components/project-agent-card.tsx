"use client"

import { useId, useState } from "react"
import Link from "next/link"
import { useQueryClient } from "@tanstack/react-query"
import { isAxiosError } from "axios"
import { useSnackbar } from "notistack"
import { Server } from "lucide-react"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Label } from "@/shared/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { AgentStatusBadge } from "@/shared/components/myui/agent-status-badge"
import { CircularSpinner } from "@/shared/components/myui/circular-spinner"
import { projectQueries } from "@/features/project/useProjectQueries"
import type { Agent } from "@/features/agent/types"
import type { ProjectAgent, ProjectErrorResponse } from "@/features/project/types"
import { cn } from "@/shared/lib/utils"

const MIN_PORT = 1
const MAX_PORT = 65535

/** A whole number from 1 to 65535, anything else is `null`. */
function toPort(value?: string | null) {
  if (!value || !/^\d+$/.test(value.trim())) {
    return null
  }

  const port = Number(value)
  return port >= MIN_PORT && port <= MAX_PORT ? port : null
}

function ProjectAgentCard({
  projectId,
  agent,
  agents,
}: {
  projectId: string
  agent: ProjectAgent | null
  agents: Agent[]
}) {
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(
    agent?.id ?? null,
  )
  // Empty means "keep the port the project already has", the api skips it.
  const [appPort, setAppPort] = useState("")
  const portInputId = useId()
  const queryClient = useQueryClient()
  const { enqueueSnackbar } = useSnackbar()
  const { mutate: setAgent, isPending } =
    projectQueries.useSetProjectAgent(projectId)

  const parsedPort = toPort(appPort)
  const isPortEmpty = appPort.trim() === ""
  const isPortInvalid = !isPortEmpty && parsedPort === null
  const hasAgentChanged = selectedAgentId !== agent?.id

  const connectAgent = () => {
    if (!selectedAgentId || isPortInvalid) {
      return
    }

    setAgent(
      { agentId: selectedAgentId, appPort: parsedPort ?? undefined },
      {
        // The api answers with the whole project, so the cache can take it as is.
        onSuccess: (response) => {
          queryClient.setQueryData(["project", projectId], response)
          setAppPort("")
          // A running container keeps its old port until the next deploy.
          enqueueSnackbar(
            agent
              ? "Server saved. Deploy again to apply the changes"
              : "Server connected to this project",
            {
              variant: "success",
              autoHideDuration: 3000,
            },
          )
        },
        onError: (error) => {
          const message = isAxiosError<ProjectErrorResponse>(error)
            ? error.response?.data?.error
            : undefined
          enqueueSnackbar(
            message ?? "Failed to set the agent, please try again",
            {
              variant: "error",
              autoHideDuration: 3000,
            },
          )
        },
      },
    )
  }

  const nameById = (value: string | null) =>
    agents.find((item) => item.id === value)?.name ?? "Select agent"

  return (
    <Card size="sm" className="h-full">
      <CardHeader className="flex items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <Server className="size-4 text-muted-foreground" />
          Server
        </CardTitle>
        {agent ? <AgentStatusBadge status={agent.status} /> : null}
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {agent ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
            <span className="truncate text-sm font-medium">{agent.name}</span>
            <span className="font-mono text-xs text-muted-foreground">
              port {agent.port}
            </span>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Pick the server this project should run on.
          </p>
        )}

        {agents.length === 0 ? (
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/agents" />}
          >
            Create agent
          </Button>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor={portInputId}>App Port</Label>
              <Input
                id={portInputId}
                type="number"
                inputMode="numeric"
                min={MIN_PORT}
                max={MAX_PORT}
                step={1}
                placeholder="3000"
                value={appPort}
                onChange={(event) => setAppPort(event.target.value)}
                aria-invalid={isPortInvalid}
                aria-describedby={`${portInputId}-hint`}
                className="font-mono"
              />
              <p
                id={`${portInputId}-hint`}
                className={cn(
                  "text-xs",
                  isPortInvalid ? "text-destructive" : "text-muted-foreground",
                )}
              >
                {isPortInvalid
                  ? `Enter a port between ${MIN_PORT} and ${MAX_PORT}`
                  : "The port your app listens on inside the container"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={selectedAgentId}
                onValueChange={(value) => setSelectedAgentId(value as string)}
              >
                <SelectTrigger className="min-w-48 flex-1">
                  <SelectValue placeholder="Select agent">
                    {(value: string | null) => nameById(value)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectGroup>
                    {agents.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>

              <Button
                size="sm"
                disabled={
                  !selectedAgentId ||
                  isPortInvalid ||
                  (!hasAgentChanged && parsedPort === null) ||
                  isPending
                }
                onClick={connectAgent}
              >
                {isPending ? (
                  <CircularSpinner size="xs" data-icon="inline-start" />
                ) : null}
                {agent ? "Change" : "Connect"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export { ProjectAgentCard }
