/* eslint-disable @next/next/no-img-element */
'use client'

/**
 * @file components/profile/ProfileCard.tsx
 * @brief Profile modal component displayed in the center of the screen with view, edit, and soft-delete capabilities.
 */

import React, { useState, useRef } from 'react'
import { User, Camera, LogOut, Trash2, Edit2, Save } from 'lucide-react'
import { updateProfile, softDeleteAccount } from '@/app/profile/actions'
import { logout } from '@/app/entry/actions/auth'
import {
  Modal,
  ModalContent,
  ModalFooter,
  ModalHeader,
} from '@/components/ui/Modal'

export interface ProfileCardProps {
  isOpen: boolean
  onClose: () => void
  currentUserEmail?: string
  currentUsername?: string
  currentUserAvatar?: string | null
  onProfileUpdate?: (updated: { username: string; avatarUrl: string | null }) => void
}

interface ProfileAvatarProps {
  isEditing: boolean
  avatarSrc: string
  name: string
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

function ProfileAvatar({
  isEditing,
  avatarSrc,
  name,
  fileInputRef,
  onFileChange,
}: ProfileAvatarProps) {
  if (isEditing) {
    return (
      <div className="relative shrink-0">
        <div
          role="button"
          tabIndex={0}
          aria-label="Change profile picture"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              fileInputRef.current?.click()
            }
          }}
          className="group relative h-28 w-28 cursor-pointer overflow-hidden rounded-full border-2 border-sky-400/80 bg-slate-700/50 shadow-xl transition hover:opacity-95"
        >
          <img
            src={avatarSrc}
            alt="Profile picture"
            onError={(e) => {
              e.currentTarget.src = '/no_pic.png'
            }}
            className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <Camera className="h-6 w-6 text-sky-300" />
            <span className="mt-1 text-[11px] font-medium">Change photo</span>
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={onFileChange}
          className="hidden"
        />
      </div>
    )
  }

  const altText = name || 'Profile picture'
  return (
    <div className="relative shrink-0">
      <div className="relative h-28 w-28 overflow-hidden rounded-full border-2 border-white/20 bg-slate-700/50 shadow-xl">
        <img
          src={avatarSrc}
          alt={altText}
          onError={(e) => {
            e.currentTarget.src = '/no_pic.png'
          }}
          className="h-full w-full object-cover"
        />
      </div>
    </div>
  )
}

interface ProfileNameSectionProps {
  isEditing: boolean
  name: string
  nameError: string | null
  serverError: string | null
  currentUserEmail?: string
  onNameChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

function ProfileNameSection({
  isEditing,
  name,
  nameError,
  serverError,
  currentUserEmail,
  onNameChange,
}: ProfileNameSectionProps) {
  if (isEditing) {
    const borderClass = nameError
      ? 'border-red-500 focus:border-red-400'
      : 'border-white/10 focus:border-sky-400/60'

    return (
      <div className="min-w-0 flex-1">
        {nameError && (
          <p className="mb-1 text-xs font-semibold text-red-400">
            {nameError}
          </p>
        )}
        <input
          type="text"
          value={name}
          onChange={onNameChange}
          placeholder="Enter your name"
          className={`w-full rounded-lg border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none transition ${borderClass}`}
        />
        {serverError && (
          <p className="mt-2 text-xs text-red-400">{serverError}</p>
        )}
      </div>
    )
  }

  const displayName = name || 'No name'
  return (
    <div className="min-w-0 flex-1">
      <h3 className="break-words text-xl font-bold text-white">{displayName}</h3>
      {currentUserEmail && (
        <p className="mt-1 break-all text-xs text-slate-400">{currentUserEmail}</p>
      )}
      {serverError && (
        <p className="mt-2 text-xs text-red-400">{serverError}</p>
      )}
    </div>
  )
}

interface ProfileActionsProps {
  isEditing: boolean
  isSaving: boolean
  isDeleting: boolean
  canSave: boolean
  onSave: () => void
  onDelete: () => void
  onStartEditing: () => void
}

function ProfileActions({
  isEditing,
  isSaving,
  isDeleting,
  canSave,
  onSave,
  onDelete,
  onStartEditing,
}: ProfileActionsProps) {
  if (isEditing) {
    return (
      <button
        type="button"
        onClick={onSave}
        disabled={!canSave}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/15 px-3 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/25 hover:text-white disabled:opacity-50"
      >
        <Save className="h-3.5 w-3.5" />
        <span>{isSaving ? 'Saving...' : 'Save'}</span>
      </button>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={onDelete}
        disabled={isDeleting}
        className="mr-auto inline-flex items-center gap-1.5 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20 disabled:opacity-50"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>{isDeleting ? 'Deleting' : 'Delete account'}</span>
      </button>
      <button
        type="button"
        onClick={onStartEditing}
        title="Edit"
        aria-label="Edit"
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
      >
        <Edit2 className="h-4 w-4" />
      </button>
      <form action={async () => { await logout() }}>
        <button
          type="submit"
          title="Sign out"
          aria-label="Sign out"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </form>
    </>
  )
}

function resolveAvatarSrc(previewUrl: string | null, currentUserAvatar?: string | null): string {
  if (previewUrl) return previewUrl
  if (currentUserAvatar) return currentUserAvatar
  return '/no_pic.png'
}

async function executeProfileSave(
  name: string,
  selectedFile: File | null,
  currentUserAvatar?: string | null
): Promise<{ error?: string; username?: string; avatarUrl?: string | null }> {
  const formData = new FormData()
  formData.append('username', name.trim())
  if (selectedFile) {
    formData.append('profile_pic', selectedFile)
  }

  try {
    const res = await updateProfile(formData)
    if (res.error) {
      return { error: res.error }
    }
    if (res.success) {
      return {
        username: res.username,
        avatarUrl: res.avatarUrl ?? currentUserAvatar ?? null,
      }
    }
    return {}
  } catch {
    return { error: 'An unexpected error occurred while saving.' }
  }
}

type ProfileModalBodyProps = Omit<ProfileCardProps, 'isOpen'>

function ProfileModalBody({
  onClose,
  currentUserEmail,
  currentUsername,
  currentUserAvatar,
  onProfileUpdate,
}: ProfileModalBodyProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [name, setName] = useState(currentUsername || '')
  const [nameError, setNameError] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setName(val)
    if (!val.trim()) {
      setNameError("Hey! You can't do that")
    } else {
      setNameError(null)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      setPreviewUrl(URL.createObjectURL(file))
    }
  }

  const handleSave = async () => {
    if (!name.trim()) {
      setNameError("Hey! You can't do that")
      return
    }

    setIsSaving(true)
    setServerError(null)

    const res = await executeProfileSave(name, selectedFile, currentUserAvatar)
    setIsSaving(false)

    if (res.error) {
      setServerError(res.error)
    } else if (res.username) {
      setIsEditing(false)
      onProfileUpdate?.({
        username: res.username,
        avatarUrl: res.avatarUrl ?? null,
      })
    }
  }

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to delete your account?'
    )
    if (!confirmed) return

    setIsDeleting(true)
    setServerError(null)

    const res = await softDeleteAccount()
    if (res?.error) {
      setServerError(res.error)
      setIsDeleting(false)
    }
  }

  const currentAvatarSrc = resolveAvatarSrc(previewUrl, currentUserAvatar)

  return (
    <>
      <ModalHeader
        title="Profile"
        description="Manage your account details"
        icon={<User className="h-5 w-5" />}
        onClose={onClose}
        closeLabel="Close profile"
      />

      <ModalContent className="flex items-center gap-5 overflow-y-auto px-5 py-5 text-left">
        <ProfileAvatar
          isEditing={isEditing}
          avatarSrc={currentAvatarSrc}
          name={name}
          fileInputRef={fileInputRef}
          onFileChange={handleFileChange}
        />

        <ProfileNameSection
          isEditing={isEditing}
          name={name}
          nameError={nameError}
          serverError={serverError}
          currentUserEmail={currentUserEmail}
          onNameChange={handleNameChange}
        />
      </ModalContent>

      <ModalFooter>
        <ProfileActions
          isEditing={isEditing}
          isSaving={isSaving}
          isDeleting={isDeleting}
          canSave={!isSaving && Boolean(name.trim())}
          onSave={handleSave}
          onDelete={handleDeleteAccount}
          onStartEditing={() => setIsEditing(true)}
        />
      </ModalFooter>
    </>
  )
}

export function ProfileCard({
  isOpen,
  onClose,
  currentUserEmail,
  currentUsername,
  currentUserAvatar,
  onProfileUpdate,
}: ProfileCardProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Profile"
      size="sm"
    >
      <ProfileModalBody
        onClose={onClose}
        currentUserEmail={currentUserEmail}
        currentUsername={currentUsername}
        currentUserAvatar={currentUserAvatar}
        onProfileUpdate={onProfileUpdate}
      />
    </Modal>
  )
}
