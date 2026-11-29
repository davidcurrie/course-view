import { useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import MuiButton from '@mui/material/Button'
import { FileUploader } from './FileUploader'

interface CourseUploadProps {
  onCourseSelect: (file: File) => void
  onPurplePenSelect?: (file: File | null) => void
}

export function CourseUpload({ onCourseSelect, onPurplePenSelect }: CourseUploadProps) {
  const [courseFile, setCourseFile] = useState<File | null>(null)
  const [purplePenFile, setPurplePenFile] = useState<File | null>(null)

  const handleFileSelect = (file: File) => {
    setCourseFile(file)
    onCourseSelect(file)
  }

  const handlePurplePenSelect = (file: File | null) => {
    setPurplePenFile(file)
    onPurplePenSelect?.(file)
  }

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h6" gutterBottom>
          Course Data
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Upload course data in IOF XML format (exported from Condes or Purple Pen)
        </Typography>
      </Box>

      <FileUploader
        accept=".xml"
        onFileSelect={handleFileSelect}
        label="IOF XML File"
        description="Course data in IOF XML v3 (or v2 with British National Grid) format"
        maxSize={5}
        currentFile={courseFile}
      />

      {onPurplePenSelect && (
        <>
          <FileUploader
            accept=".ppen"
            onFileSelect={handlePurplePenSelect}
            label="Purple Pen File (optional)"
            description="Adds control descriptions. When present, courses and control codes come from the .ppen file and the IOF XML is only used to position them on the map."
            maxSize={5}
            currentFile={purplePenFile}
          />
          {purplePenFile && (
            <MuiButton size="small" onClick={() => handlePurplePenSelect(null)} sx={{ mt: 1 }}>
              Remove Purple Pen file
            </MuiButton>
          )}
        </>
      )}

      <Alert severity="info" sx={{ mt: 2 }}>
        <AlertTitle>Export Instructions</AlertTitle>
        <List dense disablePadding>
          <ListItem disablePadding>
            <ListItemText
              primary={
                <Typography variant="body2">
                  <strong>Condes:</strong> File → Export → IOF XML v3
                </Typography>
              }
            />
          </ListItem>
          <ListItem disablePadding>
            <ListItemText
              primary={
                <Typography variant="body2">
                  <strong>Purple Pen:</strong> File → Export → IOF XML Course Data
                </Typography>
              }
            />
          </ListItem>
        </List>
      </Alert>
    </Box>
  )
}
