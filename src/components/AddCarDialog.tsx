import { useState } from 'react';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';

const EMPTY_FORM = {
  model: '',
  description: '',
  year: '',
  gears: '',
  tags: [] as string[],
  tagInput: '',
};

interface AddCarDialogProps {
  open: boolean;
  onClose: () => void;
}

export const AddCarDialog = ({ open, onClose }: AddCarDialogProps) => {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddTag = () => {
    setFormData((prev) => {
      const tag = prev.tagInput.trim();
      if (!tag || prev.tags.includes(tag)) return { ...prev, tagInput: '' };
      return { ...prev, tags: [...prev.tags, tag], tagInput: '' };
    });
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData((prev) => ({ ...prev, tags: prev.tags.filter((tag) => tag !== tagToRemove) }));
  };

  const handleClose = () => {
    setSubmitError(null);
    onClose();
  };

  const handleSubmit = async () => {
    try {
      const { model, description, year, gears, tags } = formData;
      await axios.post('/api/products', { model, description, year, gears, tags });
      setFormData(EMPTY_FORM);
      handleClose();
    } catch (e) {
      setSubmitError(
        axios.isAxiosError(e) ? e.response?.data?.error ?? e.message : 'Unexpected error'
      );
    }
  };

  return (
    <Dialog open={open} onClose={handleClose}>
      <DialogTitle>Add New Car</DialogTitle>
      <DialogContent>
        {submitError && <Alert severity="error">{submitError}</Alert>}
        <TextField autoFocus margin="dense" name="model" label="Model" type="text" fullWidth
          value={formData.model} onChange={handleInputChange} />
        <TextField margin="dense" name="description" label="Description" type="text" fullWidth
          value={formData.description} onChange={handleInputChange} />
        <TextField margin="dense" name="year" label="Year" type="number" fullWidth
          value={formData.year} onChange={handleInputChange} />
        <TextField margin="dense" name="gears" label="Gears" type="number" fullWidth
          value={formData.gears} onChange={handleInputChange} />
        <Box mt={2}>
          <TextField
            margin="dense"
            name="tagInput"
            label="Tags"
            type="text"
            fullWidth
            value={formData.tagInput}
            onChange={handleInputChange}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTag();
              }
            }}
          />
          <Button variant="contained" color="primary" onClick={handleAddTag} startIcon={<AddIcon />}>
            Add Tag
          </Button>
          <Box mt={2}>
            {formData.tags.map((tag) => (
              <Chip
                key={tag}
                label={tag}
                onDelete={() => handleRemoveTag(tag)}
                deleteIcon={<CloseIcon />}
                style={{ margin: '4px' }}
              />
            ))}
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} color="primary">
          Cancel
        </Button>
        <Button onClick={handleSubmit} color="primary">
          Add Car
        </Button>
      </DialogActions>
    </Dialog>
  );
};
