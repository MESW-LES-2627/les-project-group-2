/* eslint-disable @next/next/no-img-element */
'use client'

/**
 * @file components/profile/ProfileCard.tsx
 * @brief Profile modal component displayed in the center of the screen with view, edit, and soft-delete capabilities.
 */

import React, { useState, useRef } from 'react'
import { User, Camera } from 'lucide-react'
import { updateProfile, softDeleteAccount } from '@/app/profile/actions'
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
      <div className="relative mt-2">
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
            <span className="mt-1 text-[11px] font-medium">Trocar foto</span>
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
    <div className="relative mt-2">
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
  currentUserEmail?: string
  onNameChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

function ProfileNameSection({
  isEditing,
  name,
  nameError,
  currentUserEmail,
  onNameChange,
}: ProfileNameSectionProps) {
  if (isEditing) {
    const borderClass = nameError
      ? 'border-red-500 focus:border-red-400'
      : 'border-white/20 focus:border-white/40'

    return (
      <div className="mt-4 w-full">
        {nameError && (
          <p className="mb-1 text-xs font-semibold text-red-400">
            {nameError}
          </p>
        )}
        <div className="relative">
          <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={name}
            onChange={onNameChange}
            placeholder="Enter your name"
            className={`w-full rounded-lg border bg-white/[0.03] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 outline-none transition ${borderClass}`}
          />
        </div>
      </div>
    )
  }

  const displayName = name || 'No name'
  return (
    <div className="mt-4 w-full">
      <h3 className="text-xl font-bold text-white">{displayName}</h3>
      {currentUserEmail && (
        <p className="mt-1 text-xs text-slate-400">{currentUserEmail}</p>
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
        className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-sky-500 disabled:opacity-50"
      >
        {isSaving ? 'Saving...' : 'Save'}
      </button>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={onDelete}
        disabled={isDeleting}
        className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-50"
      >
        {isDeleting ? 'Deleting' : 'Delete account'}
      </button>
      <button
        type="button"
        onClick={onStartEditing}
        className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/[0.06] hover:text-white"
      >
        Edit
      </button>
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

      <ModalContent className="flex flex-col items-center overflow-y-auto px-5 py-5 text-center">
        <div className="flex w-full flex-col items-center rounded-xl border border-white/10 bg-white/[0.03] px-5 py-6">
          {/* Profile Picture Large in the Center */}
          <ProfileAvatar
            isEditing={isEditing}
            avatarSrc={currentAvatarSrc}
            name={name}
            fileInputRef={fileInputRef}
            onFileChange={handleFileChange}
          />

          {/* Name area */}
          <ProfileNameSection
            isEditing={isEditing}
            name={name}
            nameError={nameError}
            currentUserEmail={currentUserEmail}
            onNameChange={handleNameChange}
          />
        </div>

        {/* Feedback message */}
        {serverError && (
          <p className="mt-3 text-xs text-red-400">{serverError}</p>
        )}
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
